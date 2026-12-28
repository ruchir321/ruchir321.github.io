import { handleBeaconRequest, type BeaconEnv } from './collector.ts';

export default {
  async fetch(request: Request, env: BeaconEnv = {}): Promise<Response> {
    return handleBeaconRequest(request, env);
  },
};
