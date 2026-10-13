import axios from "axios";

/**
 * Every request rides on the httpOnly session cookie the backend sets on
 * login (see server/src/modules/auth). We never touch or store the token
 * on the client, which is why withCredentials is mandatory here.
 */
const getBaseURL = () => {
  // If running in a browser accessed via ngrok, network IP, or public domain,
  // use relative "" so requests route through Vite's proxy to the backend.
  if (
    typeof window !== "undefined" &&
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1"
  ) {
    return "";
  }
  return import.meta.env.VITE_API_URL ?? "";
};

export const api = axios.create({
  baseURL: getBaseURL(),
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
