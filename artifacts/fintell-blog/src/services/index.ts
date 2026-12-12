import type { ApiMode, BlogServices } from './contracts';
import { createHttpServices } from './http/httpServices';
import { createMockServices } from './mock/mockServices';

export * from './contracts';

// Static check allows Vite to dead-code-eliminate the mock adapter when VITE_API_MODE=http.
export const apiMode: ApiMode =
  import.meta.env.VITE_API_MODE === 'http' ? 'http' : 'mock';

export const services: BlogServices =
  import.meta.env.VITE_API_MODE === 'http'
    ? createHttpServices()
    : createMockServices();
