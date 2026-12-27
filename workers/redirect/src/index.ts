import { handleRedirectRequest } from './router.ts';

export default {
  async fetch(request: Request): Promise<Response> {
    return handleRedirectRequest(request);
  },
};
