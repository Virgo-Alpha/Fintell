import { useQuery } from "@tanstack/react-query";
import { useServices } from "@/features/services/ServicesContext";

export function useAuthorProfile(username: string | undefined) {
  const services = useServices();
  return useQuery({
    queryKey: ["authors", username ?? ""],
    queryFn: () => services.authors.getProfile(username!),
    enabled: Boolean(username),
    retry: false,
  });
}
