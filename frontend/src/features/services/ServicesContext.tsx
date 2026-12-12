import { createContext, useContext, type ReactNode } from "react";
import { services as defaultServices, type BlogServices } from "@/services";

const ServicesContext = createContext<BlogServices>(defaultServices);

export function ServicesProvider({
  services = defaultServices,
  children,
}: {
  services?: BlogServices;
  children: ReactNode;
}) {
  return (
    <ServicesContext.Provider value={services}>
      {children}
    </ServicesContext.Provider>
  );
}

export function useServices(): BlogServices {
  return useContext(ServicesContext);
}
