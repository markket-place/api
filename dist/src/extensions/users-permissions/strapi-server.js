"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const user_1 = __importDefault(require("./content-types/user"));
exports.default = (plugin) => {
    plugin.contentTypes.user = user_1.default;
    return plugin;
};
