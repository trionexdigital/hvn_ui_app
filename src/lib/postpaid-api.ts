import type { User } from './data';
import { request } from './api';

export function authenticatedServerRequest(_user: User, path: string, body: unknown) {
    return request(path, body);
}
