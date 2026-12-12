import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, type RenderOptions } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ReactElement } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AuthProvider } from '@/features/auth/AuthContext';
import { ServicesProvider } from '@/features/services/ServicesContext';
import { ThemeProvider } from '@/features/theme/ThemeContext';
import type { BlogServices } from '@/services/contracts';
import { createMockServices } from '@/services/mock/mockServices';

export interface RenderAppOptions extends Omit<RenderOptions, 'wrapper'> {
  initialEntries?: string[];
  services?: BlogServices;
}

export function renderWithProviders(
  ui: ReactElement,
  options: RenderAppOptions = {},
) {
  const {
    initialEntries = ['/'],
    services = createMockServices({ latencyMs: 0 }),
    ...renderOptions
  } = options;

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
      mutations: {
        retry: false,
      },
    },
  });

  function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <ServicesProvider services={services}>
            <AuthProvider>
              <TooltipProvider>
                <MemoryRouter initialEntries={initialEntries}>
                  {children}
                </MemoryRouter>
              </TooltipProvider>
            </AuthProvider>
          </ServicesProvider>
        </ThemeProvider>
      </QueryClientProvider>
    );
  }

  return {
    services,
    queryClient,
    ...render(ui, { wrapper: Wrapper, ...renderOptions }),
  };
}
