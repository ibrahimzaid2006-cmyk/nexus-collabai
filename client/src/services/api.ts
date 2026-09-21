import axios from "axios";

/**
 * Every request rides on the httpOnly session cookie the backend sets on
 * login (see server/src/modules/auth). We never touch or store the token
 * on the client, which is why withCredentials is mandatory here.
 */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "",
  withCredentials: true,
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Let route guards handle the redirect; just surface a clean error.
      return Promise.reject(new Error(error.response?.data?.message ?? "Session expired"));
    }
    return Promise.reject(new Error(error.response?.data?.message ?? error.message ?? "Request failed"));
  }
);
