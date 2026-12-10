import { useEffect } from "react";
import { useNavigate } from "react-router";
import { trpc } from "@/providers/trpc";
import { LOGIN_PATH } from "@/const";

export function useAuth({ redirectOnUnauthenticated = false, redirectPath = LOGIN_PATH } = {}) {
  const navigate = useNavigate();
  const { data: user, isPending: isLoading, error } = trpc.auth.me.useQuery(undefined, {
    retry: false,
  });
  const { mutate: logout } = trpc.auth.logout.useMutation({
    onSuccess: () => {
      window.location.assign(LOGIN_PATH);
    },
  });

  useEffect(() => {
    if (redirectOnUnauthenticated && error?.data?.code === "UNAUTHORIZED") {
      navigate(redirectPath, { replace: true });
    }
  }, [error, navigate, redirectOnUnauthenticated, redirectPath]);

  return { user, isLoading, error, logout: () => logout() };
}
