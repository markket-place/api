"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// src/extensions/users-permissions/content-types/user/index.js
const schema_json_1 = __importDefault(require("./schema.json"));
// import lifecycles from './lifecycles';
exports.default = {
    // lifecycles,
    schema: schema_json_1.default,
};
