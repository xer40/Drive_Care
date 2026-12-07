function createLoginHandler({
    pool,
    bcrypt,
    signToken,
    requireFields,
    HttpError
}) {
    return async (req, res) => {
        const { username, password } = req.body;

        requireFields(req.body, ['username', 'password']);

        const result = await pool.query(
            `SELECT id, username, email, avatar_url,
            created_at, updated_at, password_hash
            FROM users WHERE username = $1`,
            [String(username).trim()]
        );

        const row = result.rows[0];

        const passwordMatches =
            row && typeof password === 'string'
                ? await bcrypt.compare(password, row.password_hash)
                : false;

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