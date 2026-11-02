import { hashPassword } from '../utilities/password.js';

// Hash new passwords; leave values that are already scrypt hashes alone.
const toPasswordHash = async (password) =>
    String(password).startsWith('scrypt$') ? password : hashPassword(String(password));

export const addNewUser = async (req, res, pgConnection) => {
    try {
        // const { userName, password, email, role, firstName, lastName, createdAt, lastLoginAt } = req.body;
        const { userName, password, email, role, firstName, lastName } = req.body;
        // if (!userName || !password || !email || !role || !firstName || !lastName || !createdAt || !lastLoginAt) {
        if (!userName || !password || !email || !role || !firstName || !lastName ) {
            return res.status(400).json({ errorMessage: 'All fields are required' });
        }
        // createdAt / lastLoginAt were never defined here, so this endpoint always failed.
        // Passwords were also stored as plain text; they are now hashed like the login expects.
        const query = `
            INSERT INTO TB_USERS (USERNAME, PASSWORD_HASH, EMAIL, ROLE, FIRST_NAME, LAST_NAME, CREATED_AT)
            VALUES ($1, $2, $3, $4, $5, $6, NOW())
            RETURNING USER_ID
        `;
        const values = [userName, await toPasswordHash(password), email, role, firstName, lastName];
        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            return res.status(200).json({ message: 'New user added successfully', userId: result.rows[0].user_id });
        } else {
            return res.status(400).json({ errorMessage: 'Failed to add new user' });
        }
    } catch (error) {
        console.error('Error adding new user:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while adding new user' });
    }
}

export const getAllUsers = async (req, res, pgConnection) => {
    try {
        const query = `
            SELECT USER_ID, USERNAME, EMAIL, ROLE, FIRST_NAME, LAST_NAME, CREATED_AT, LAST_LOGIN_AT
            FROM TB_USERS
        `;
        const result = await pgConnection.query(query);
        if (result.rowCount > 0) {
            return res.status(200).json({ users: result.rows });
        } else {
            return res.status(404).json({ errorMessage: 'No users found' });
        }
    } catch (error) {
        console.error('Error fetching all users:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while fetching all users' });
    }
}

export const getUserById = async (req, res, pgConnection) => {
    try {
        const { userId } = req.body;
        if (!userId) {
            return res.status(400).json({ errorMessage: 'User ID is required' });
        }
        const query = `
            SELECT USER_ID, USERNAME, EMAIL, ROLE, FIRST_NAME, LAST_NAME, CREATED_AT, LAST_LOGIN_AT
            FROM TB_USERS WHERE USER_ID = $1
        `;
        const values = [userId];
        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            return res.status(200).json({ user: result.rows[0] });
        } else {
            return res.status(404).json({ errorMessage: `No user found with ID: ${userId}` });
        }
    } catch (error) {
        console.error('Error fetching user by ID:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while fetching user ' });
    }
}

export const getUserByRole = async (req, res, pgConnection) => {
    try {
        const { userRole } = req.body;
        if (!userRole) {
            return res.status(400).json({ errorMessage: 'User role is required' });
        }
        const query = `
            SELECT USER_ID, USERNAME, EMAIL, ROLE, FIRST_NAME, LAST_NAME, CREATED_AT, LAST_LOGIN_AT
            FROM TB_USERS WHERE ROLE = $1
        `;
        const values = [userRole];
        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            return res.status(200).json({ user: result.rows[0] });
        } else {
            return res.status(404).json({ errorMessage: `No user found with role: ${userRole}` });
        }
    } catch (error) {
        console.error('Error fetching user by ID:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while fetching user' });
    }
}

export const updateUser = async (req, res, pgConnection) => {
    try {
        const { userId, userName, password, email, role, firstName, lastName } = req.body;
        if (!userId || !userName || !password || !email || !role || !firstName || !lastName) {
            return res.status(400).json({ errorMessage: 'All fields are required' });
        }
        const query = `
            UPDATE TB_USERS
            SET USERNAME = $1, PASSWORD_HASH = $2, EMAIL = $3, ROLE = $4, FIRST_NAME = $5, LAST_NAME = $6
            WHERE USER_ID = $7
            RETURNING USER_ID
        `;
        const values = [userName, await toPasswordHash(password), email, role, firstName, lastName, userId];
        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            return res.status(200).json({ message: 'User updated successfully', userId: result.rows[0].user_id });
        } else {
            return res.status(400).json({ errorMessage: `Failed to update user with ID: ${userId}` });
        }
    } catch (error) {
        console.error('Error updating user:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while updating user' });
    }
}

export const deleteUser = async (req, res, pgConnection) => {
    try {
        const { userId } = req.body;
        if (!userId) {
            return res.status(400).json({ errorMessage: 'User ID is required' });
        }
        const query = `
            DELETE FROM TB_USERS WHERE USER_ID = $1
        `;
        const values = [userId];
        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            return res.status(200).json({ message: 'User deleted successfully' });
        } else {
            return res.status(400).json({ errorMessage: `Failed to delete user with ID: ${userId}` });
        }
    } catch (error) {
        console.error('Error deleting user:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while deleting user' });
    }
}