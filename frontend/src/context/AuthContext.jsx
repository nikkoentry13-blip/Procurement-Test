import { createContext, useContext, useEffect, useState, useCallback } from "react";
import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;
const STORAGE_KEY = "assistx_auth";

const readStored = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null;
  } catch {
    return null;
  }
};

// Apply the persisted token before the first render so early requests carry it
const initialAuth = readStored();
if (initialAuth?.token) {
  axios.defaults.headers.common["Authorization"] = `Bearer ${initialAuth.token}`;
}

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [auth, setAuth] = useState(initialAuth);

  const applyAuth = useCallback((next) => {
    if (next?.token) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      axios.defaults.headers.common["Authorization"] = `Bearer ${next.token}`;
    } else {
      localStorage.removeItem(STORAGE_KEY);
      delete axios.defaults.headers.common["Authorization"];
    }
    setAuth(next || null);
  }, []);

  // Auto-logout on 401 (expired/invalid/removed account)
  useEffect(() => {
    const id = axios.interceptors.response.use(
      (res) => res,
      (err) => {
        if (err?.response?.status === 401 && localStorage.getItem(STORAGE_KEY)) {
          applyAuth(null);
        }
        return Promise.reject(err);
      }
    );
    return () => axios.interceptors.response.eject(id);
  }, [applyAuth]);

  const login = useCallback(
    async (loginId, password) => {
      const res = await axios.post(`${API}/auth/login`, {
        login_id: loginId,
        password,
      });
      applyAuth(res.data);
      return res.data.user;
    },
    [applyAuth]
  );

  const register = useCallback(async (fullName, department, password) => {
    const res = await axios.post(`${API}/auth/register`, {
      full_name: fullName,
      department,
      password,
    });
    return res.data;
  }, []);

  const logout = useCallback(() => applyAuth(null), [applyAuth]);

  const updateUser = useCallback((nextUser) => {
    setAuth((prev) => {
      if (!prev) return prev;
      const next = { ...prev, user: { ...prev.user, ...nextUser } };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const value = {
    user: auth?.user || null,
    token: auth?.token || null,
    isAdmin: auth?.user?.role === "Admin",
    login,
    register,
    logout,
    updateUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
