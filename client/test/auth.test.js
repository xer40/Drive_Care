/**
 * Unit tests for the login handler (server/routes/authHandlers.js), with a fake database, bcrypt and token
 *   signer.
 *
 * **Module name:** client/test/auth.test  
 * **Programmer(s):** Angel Saavedra  
 * **Date:** 2026-12-07
 *
 * **Important functions (inputs -> outputs):**
 *
 * - Successful login returns the user and token; wrong passwords, unknown usernames and non-text passwords
 *   are rejected with 401; the password hash is never returned.
 *
 * **Algorithm / design choice:**
 *
 * Dependency injection: the handler takes its tools as arguments, so the tests run without a database.
 *
 * @module client/test/auth.test
 * @author Angel Saavedra
 * @since 2026-12-07
 */
import { describe, it, expect, vi, beforeEach } from "vitest"
import authHandlers from "../../server/routes/authHandlers.js"

const { createLoginHandler } = authHandlers

describe("Authentication - Login Unit Testing", () => {

    let pool
    let bcrypt
    let signToken
    let login
    let res

    const testUser = {
        id: 1,
        username: "TestUser",
        email: "test@example.com",
        password_hash: "mockHash"
    }

    class HttpError extends Error {
        constructor(status, message) {
            super(message)
            this.status = status
        }
    }

    beforeEach(() => {

        pool = {
            query: vi.fn()
        }

        bcrypt = {
            compare: vi.fn()
        }

        signToken = vi.fn().mockReturnValue("mockToken")

        res = {
            json: vi.fn()
        }

        login = createLoginHandler({
            pool,
            bcrypt,
            signToken,
            requireFields: vi.fn(),
            HttpError
        })

    })

    // Test Case 1
    it("Successful login with valid credentials", async () => {

        pool.query.mockResolvedValue({
            rows: [testUser]
        })

        bcrypt.compare.mockResolvedValue(true)

        await login({
            body: {
                username: "TestUser",
                password: "TestPassword"
            }
        }, res)

        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                success: true,
                message: "Login successful!",
                username: "TestUser",
                token: "mockToken"
            })
        )

    })

    // Test Case 2
    it("Reject login with incorrect password", async () => {

        pool.query.mockResolvedValue({
            rows: [testUser]
        })

        bcrypt.compare.mockResolvedValue(false)

        await expect(login({
            body: {
                username: "TestUser",
                password: "WrongPassword"
            }
        }, res)).rejects.toMatchObject({
            status: 401,
            message: "Invalid username or password."
        })

    })

    // Test Case 3
    it("Reject login with nonexistent username", async () => {

        pool.query.mockResolvedValue({
            rows: []
        })

        await expect(login({
            body: {
                username: "UnknownUser",
                password: "TestPassword"
            }
        }, res)).rejects.toMatchObject({
            status: 401,
            message: "Invalid username or password."
        })

        expect(bcrypt.compare).not.toHaveBeenCalled()

    })

    // Test Case 4
    it("Reject password that is not a string", async () => {

        pool.query.mockResolvedValue({
            rows: [testUser]
        })

        await expect(login({
            body: {
                username: "TestUser",
                password: 12345
            }
        }, res)).rejects.toMatchObject({
            status: 401
        })

    })

    // Test Case 5
    it("Does not expose password hash", async () => {

        pool.query.mockResolvedValue({
            rows: [testUser]
        })

        bcrypt.compare.mockResolvedValue(true)

        await login({
            body: {
                username: "TestUser",
                password: "TestPassword"
            }
        }, res)

        const response = res.json.mock.calls[0][0]

        expect(response.user).not.toHaveProperty(
            "password_hash"
        )

    })

})