/**
 * Builds the login request handler from the tools it needs, so it can be unit tested without a database.
 *
 * **Module name:** server/routes/authHandlers  
 * **Programmer(s):** Angel Saavedra, Daniel Ray  
 * **Date:** 2026-12-07
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `createLoginHandler({ pool, bcrypt, signToken, requireFields, HttpError, userColumns })` -> an Express
 *   handler that checks the username and password and responds `{ success, token, user }`, or throws a 401
 *   HttpError.
 *
 * **Algorithm / design choice:**
 *
 * Dependency injection (factory function): routes/auth.js passes the real database and bcrypt, and
 *   client/test/auth.test.js passes fakes.
 *
 * @module server/routes/authHandlers
 * @author Angel Saavedra, Daniel Ray
 * @since 2026-12-07
 */
// Builds the POST /api/login handler. Its tools are passed in, so tests can give it fakes instead of the
// real database (see client/test/auth.test.js); routes/auth.js passes the real ones
function createLoginHandler({
    pool,
    bcrypt,
    signToken,
    requireFields,
    HttpError,
    userColumns = 'id, username, email, avatar_url, display_name, created_at, updated_at'
}) {
    return async (req, res) => {
        const { username, password } = req.body;

        requireFields(req.body, ['username', 'password']);

        const result = await pool.query(
            `SELECT ${userColumns}, password_hash FROM users WHERE username = $1`,
            [String(username).trim()]
        );

        const row = result.rows[0];

        const passwordMatches =
            row && typeof password === 'string'
                ? await bcrypt.compare(password, row.password_hash)
                : false;

        // Same message for unknown users and wrong passwords, so nobody can probe for valid usernames
        if (!passwordMatches) {
            throw new HttpError(
                401,
                'Invalid username or password.'
            );
        }

        const { password_hash, ...user } = row;

        return res.json({
            success: true,
            message: 'Login successful!',
            username: user.username,
            user,
            token: signToken(user),
        });
    };
}

module.exports = { createLoginHandler };