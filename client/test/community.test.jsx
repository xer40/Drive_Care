// @vitest-environment jsdom
/**
 * Tests for the community page, rendered in a fake browser (jsdom) with the API mocked.
 *
 * **Module name:** client/test/community.test  
 * **Programmer(s):** Angel Saavedra, Daniel Ray  
 * **Date:** 2026-12-07
 *
 * **Important functions (inputs -> outputs):**
 *
 * - Posting: rejects empty or space-only posts, posts with only a photo, creates posts in General by
 *   default, and shows an error when posting fails.
 * - Ownership: post options appear only on your own posts, deleting asks for confirmation, and My Posts
 *   shows only yours.
 * - Trending: the View link opens and highlights the post.
 *
 * **Algorithm / design choice:**
 *
 * Vitest and Testing Library; `authFetch`, Cloudinary and the photo cropper are replaced by mocks.
 *
 * @module client/test/community.test
 * @author Angel Saavedra, Daniel Ray
 * @since 2026-12-07
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import {
    render,
    screen,
    fireEvent,
    waitFor,
    cleanup,
    within
} from "@testing-library/react"

import "@testing-library/jest-dom/vitest"
import { MemoryRouter } from "react-router-dom"

import Community from "../src/Pages/community.jsx"
import { authFetch } from "../src/auth.js"
import { uploadPostPhoto } from "../src/cloudinary.js"


// Mock authentication

vi.mock("../src/auth.js", () => ({
    authFetch: vi.fn(),

    getTokenPayload: () => ({
        id: 1,
        username: "TestUser"
    })
}))


// Mock photo utilities

vi.mock("../src/cloudinary.js", () => ({
    checkPhotoFile: vi.fn(),
    limitedPhoto: (url) => url,
    sizedPhoto: (url) => url,
    uploadPostPhoto: vi.fn()
}))

vi.mock("../src/VehiclePhoto.jsx", () => ({
    VehiclePhoto: () => null
}))

// The 16:9 crop window needs a real browser to measure the photo, so here it accepts the photo as chosen
vi.mock("../src/Components/PhotoCropper.jsx", async () => {
    const { useEffect } = await import("react")
    return {
        default: function PhotoCropper({ file, onDone }) {
            useEffect(() => onDone(file), [file, onDone])
            return null
        }
    }
})


// Sample community posts

const mockPosts = [
    {
        id: 1,
        user_id: 1,
        username: "TestUser",
        body: "Changed my oil today",
        topic: "Maintenance",
        like_count: 3,
        comment_count: 1,
        created_at: "2026-11-30T10:00:00Z"
    },
    {
        id: 2,
        user_id: 2,
        username: "OtherUser",
        body: "Replaced my brake pads",
        topic: "Brakes",
        like_count: 5,
        comment_count: 2,
        created_at: "2026-11-30T11:00:00Z"
    }
]


// Render the Community page

async function renderCommunity() {

    render(
        <MemoryRouter>
            <Community />
        </MemoryRouter>
    )

    await screen.findByRole("button", {
        name: "Post options"
    }).catch(() =>
        screen.findByLabelText("Post options")
    )

    await screen.findAllByRole("article")
}


// Community Unit Testing

describe("Community Page Testing", () => {

    beforeEach(() => {

        vi.resetAllMocks()

        authFetch.mockImplementation(async (url, options) => {

            if (url === "/api/vehicles") {
                return { vehicles: [] }
            }

            if (options?.method === "POST") {
                return {
                    post: {
                        ...mockPosts[0],
                        id: 3,
                        ...options.body
                    }
                }
            }

            if (url === "/api/posts?sort=trending&limit=3") {
                return { posts: [] }
            }

            if (url.startsWith("/api/posts")) {
                return { posts: mockPosts }
            }

            return {}
        })

    })

    afterEach(() => {
        cleanup()
    })


    it("opens and highlights a trending post each time its View link is clicked", async ({ onTestFinished }) => {
        const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {})
        const position = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect")
            .mockReturnValue({ top: 900 })
        onTestFinished(() => {
            scrollTo.mockRestore()
            position.mockRestore()
        })
        const linkedPost = { ...mockPosts[0], id: 42, body: "Older trending post" }
        const defaultFetch = authFetch.getMockImplementation()
        authFetch.mockImplementation(async (url, options) => {
            if (url === "/api/posts/42") return { post: linkedPost }
            if (url === "/api/posts?sort=trending&limit=3") return { posts: [linkedPost] }
            return defaultFetch(url, options)
        })

        await renderCommunity()
        const view = await screen.findByRole("link", { name: "View trending post by TestUser" })
        fireEvent.click(view)
        const getLinkedCard = () => screen.getAllByRole("article").find((article) => article.dataset.postId === "42")
        const card = await waitFor(() => {
            expect(getLinkedCard()).toHaveClass("community-post-card--flash")
            return getLinkedCard()
        })
        expect(authFetch).toHaveBeenCalledWith("/api/posts/42")
        expect(screen.getAllByRole("article")).toHaveLength(mockPosts.length + 1)
        await waitFor(() => expect(scrollTo).toHaveBeenCalledWith({
            top: window.scrollY + 900 - window.innerHeight * 0.2,
            behavior: "instant"
        }))

        scrollTo.mockClear()
        fireEvent.click(view)
        expect(getLinkedCard()).not.toBe(card)
        expect(getLinkedCard()).toHaveClass("community-post-card--flash")
        await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(1))
    })

    // Test Case 1

    it("Rejects an empty post", async () => {

        await renderCommunity()

        fireEvent.click(
            screen.getByRole("button", {
                name: "Post",
                exact: true
            })
        )

        expect(authFetch).not.toHaveBeenCalledWith(
            "/api/posts",
            expect.objectContaining({
                method: "POST"
            })
        )

    })


    it("Enables Post with a photo and disables it when the photo is removed", async () => {
        await renderCommunity()

        const postText = screen.getByPlaceholderText(/Share your experience/)
        const postForm = within(postText.closest("form"))
        const submit = postForm.getByRole("button", { name: "Post", exact: true })
        expect(postForm.getByRole("combobox", { name: "Post topic" })).toHaveValue("General")
        expect(submit).toBeDisabled()
        expect(submit).toHaveAccessibleDescription("Write something or add a photo.")

        const imageUrl = "https://example.com/photo.jpg"
        uploadPostPhoto.mockResolvedValue(imageUrl)
        const fileInput = submit.closest("form").querySelector('input[type="file"]')
        vi.stubGlobal("URL", class extends URL {
            static createObjectURL() { return "blob:test-photo" }
            static revokeObjectURL() {}
        })
        try {
            fireEvent.change(fileInput, { target: { files: [new File(["photo"], "photo.jpg", { type: "image/jpeg" })] } })
            expect(submit).toBeEnabled()
            expect(submit).not.toHaveAccessibleDescription()
            const files = [new File(["photo"], "photo.jpg", { type: "image/jpeg" })]
            fireEvent.click(postForm.getByRole("button", { name: "Remove photo" }))
            expect(submit).toBeDisabled()
            fireEvent.change(fileInput, { target: { files } })
            expect(submit).toBeEnabled()
            fireEvent.click(submit)

            await waitFor(() => expect(authFetch).toHaveBeenCalledWith("/api/posts", {
                method: "POST",
                body: { body: null, topic: "General", vehicle_id: null, image_url: imageUrl }
            }))
        } finally {
            vi.unstubAllGlobals()
        }
    })


    // Test Case 2

    it("Rejects a post containing only spaces", async () => {

        await renderCommunity()


        fireEvent.change(screen.getByPlaceholderText(/Share your experience/), {
            target: { value: "   " }
        })

        expect(screen.getByRole("button", { name: "Post", exact: true })).toBeDisabled()

        expect(authFetch).not.toHaveBeenCalledWith(
            "/api/posts",
            expect.objectContaining({
                method: "POST"
            })
        )

    })


    // Test Case 3

    it("Creates a text post in General without choosing a topic", async () => {

        await renderCommunity()

        fireEvent.change(
            screen.getByPlaceholderText(
                /Share your experience/
            ),
            {
                target: {
                    value: "Changed my oil"
                }
            }
        )

        fireEvent.click(
            screen.getByRole("button", {
                name: "Post",
                exact: true
            })
        )

        expect(authFetch).toHaveBeenCalledWith("/api/posts", {
            method: "POST",
            body: { body: "Changed my oil", topic: "General", vehicle_id: null, image_url: null }
        })

    })


    // Test Case 4

    it("Successfully creates a valid post", async () => {

        await renderCommunity()

        fireEvent.change(
            screen.getByPlaceholderText(
                /Share your experience/
            ),
            {
                target: {
                    value: "Installed new tires"
                }
            }
        )

        fireEvent.change(
            screen.getByRole("combobox", { name: "Post topic" }),
            {
                target: {
                    value: "Tires"
                }
            }
        )

        fireEvent.click(
            screen.getByRole("button", {
                name: "Post",
                exact: true
            })
        )

        await waitFor(() => {

            expect(authFetch).toHaveBeenCalledWith(
                "/api/posts",
                {
                    method: "POST",
                    body: {
                        body: "Installed new tires",
                        topic: "Tires",
                        vehicle_id: null,
                        image_url: null
                    }
                }
            )

        })

        expect(
            await screen.findByText("Installed new tires")
        ).toBeInTheDocument()

    })


    // Test Case 5

    it("Displays post options for the current user's post", async () => {

        await renderCommunity()

        const ownPost = screen
            .getByText("Changed my oil today")
            .closest("article")

        expect(
            within(ownPost).getByLabelText("Post options")
        ).toBeInTheDocument()

    })


    it("Deletes a post only after confirmation in its options menu", async () => {
        await renderCommunity()

        const post = within(screen.getByText("Changed my oil today").closest("article"))
        fireEvent.click(post.getByLabelText("Post options"))
        fireEvent.click(post.getByRole("button", { name: "Delete", exact: true }))
        expect(post.queryByRole("button", { name: "Edit", exact: true })).toBeNull()

        fireEvent.click(post.getByRole("button", { name: "Cancel" }))
        expect(authFetch).not.toHaveBeenCalledWith("/api/posts/1", expect.objectContaining({ method: "DELETE" }))

        fireEvent.click(post.getByRole("button", { name: "Delete", exact: true }))
        fireEvent.click(post.getByRole("button", { name: "Confirm delete" }))

        await waitFor(() => expect(screen.queryByText("Changed my oil today")).toBeNull())
        expect(authFetch).toHaveBeenCalledWith("/api/posts/1", expect.objectContaining({ method: "DELETE" }))
    })


    // Test Case 6

    it("Hides post options for another user's post", async () => {

        await renderCommunity()

        const otherPost = screen
            .getByText("Replaced my brake pads")
            .closest("article")

        expect(
            within(otherPost).queryByLabelText("Post options")
        ).not.toBeInTheDocument()

    })


    // Test Case 7

    it("Displays only the current user's posts in My Posts", async () => {

        await renderCommunity()

        fireEvent.click(
            screen.getByRole("button", {
                name: "My Posts",
                exact: true
            })
        )

        expect(
            await screen.findByText("Changed my oil today")
        ).toBeInTheDocument()

        expect(
            screen.queryByText("Replaced my brake pads")
        ).not.toBeInTheDocument()

    })


    // Test Case 8

    it("Displays an error when post creation fails", async () => {

        await renderCommunity()

        authFetch.mockRejectedValueOnce(
            new Error("Server error")
        )

        fireEvent.change(
            screen.getByPlaceholderText(
                /Share your experience/
            ),
            {
                target: {
                    value: "Testing a failed post"
                }
            }
        )

        fireEvent.change(
            screen.getByRole("combobox", { name: "Post topic" }),
            {
                target: {
                    value: "Maintenance"
                }
            }
        )

        fireEvent.click(
            screen.getByRole("button", {
                name: "Post",
                exact: true
            })
        )

        expect(
            await screen.findByText(
                "Unable to create post: Server error"
            )
        ).toBeInTheDocument()

    })

})