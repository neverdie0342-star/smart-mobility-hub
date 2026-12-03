const DEMO_ADMIN_USERNAME = 'admin';
const DEMO_ADMIN_PASSWORD = 'admin123';

export function authenticateAdmin(username, password) {
  return username.trim() === DEMO_ADMIN_USERNAME && password === DEMO_ADMIN_PASSWORD;
}
