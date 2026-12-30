import { type RedirectEnv, handleRedirectRequest } from './router.ts';

export default {
  async fetch(request: Request, env?: RedirectEnv): Promise<Response> {
    return handleRedirectRequest(request, env);
  },
};
