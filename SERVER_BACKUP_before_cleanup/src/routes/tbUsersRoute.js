import express from 'express';
import { pgConnectionConfig } from '../utilities/pgConnectionConfig.js';
import {
    addNewUser,
    getAllUsers,
    getUserById,
    getUserByRole,
    updateUser,
    deleteUser
} from '../controllers/tbUsersController.js';

const tbUsersRoute = express.Router();

tbUsersRoute.post('/addNewUser', (req, res) => {
    addNewUser(req, res, pgConnectionConfig);
});

tbUsersRoute.get('/getAllUsers', (req, res) => {
    getAllUsers(req, res, pgConnectionConfig);
});

tbUsersRoute.post('/getUserById', (req, res) => {
    getUserById(req, res, pgConnectionConfig);
});

tbUsersRoute.post('/getUserByRole', (req, res) => {
    getUserByRole(req, res, pgConnectionConfig);
});

tbUsersRoute.put('/updateUser', (req, res) => {
    updateUser(req, res, pgConnectionConfig);
});

tbUsersRoute.delete('/deleteUser', (req, res) => {
    deleteUser(req, res, pgConnectionConfig);
});

export default tbUsersRoute;