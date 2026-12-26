export interface ProjectPlateSpec {
  plateNumber: string;
  image: string;
  depthImage: string;
  alt: string;
  depthStrength: number;
}

export const PROJECT_PLATES: Record<string, ProjectPlateSpec> = {
  'ckan-mcp-server': {
    plateNumber: '01',
    image: '/assets/plates/ckan-mcp-server.webp',
    depthImage: '/assets/plates/ckan-mcp-server_depth.webp',
    alt: 'Sculptural obsidian architectural city blocks linked by electric cobalt optical fibers to a central frosted glass prism representing the CKAN MCP Server',
    depthStrength: 0.028,
  },
  'agentic-job-search-platform': {
    plateNumber: '02',
    image: '/assets/plates/agentic-job-search-platform.webp',
    depthImage: '/assets/plates/agentic-job-search-platform_depth.webp',
    alt: 'Four suspended charcoal titanium and smoked glass architectural tiers linked by luminous cobalt vertical signal conduits depicting a 4-layer DAG',
    depthStrength: 0.03,
  },
  'world-bicycle-day': {
    plateNumber: '03',
    image: '/assets/plates/world-bicycle-day.webp',
    depthImage: '/assets/plates/world-bicycle-day_depth.webp',
    alt: 'Sculpted dark basalt relief map of downtown Toronto streets and Toronto Islands traced with glowing cobalt cycling corridors and vertical telemetry pins',
    depthStrength: 0.026,
  },
  'freight-flow': {
    plateNumber: '04',
    image: '/assets/plates/freight-flow.webp',
    depthImage: '/assets/plates/freight-flow_depth.webp',
    alt: 'Dark machined slate port monoliths along coastal headlands linked by translucent luminous cobalt ocean trade ribbons',
    depthStrength: 0.028,
  },
  'civic-heartbeat-ttc': {
    plateNumber: '05',
    image: '/assets/plates/civic-heartbeat-ttc.webp',
    depthImage: '/assets/plates/civic-heartbeat-ttc_depth.webp',
    alt: 'Three parallel undulating smoked glass and cobalt-edged harmonic wave sculptures representing Toronto subway, streetcar, and bus transit rhythms',
    depthStrength: 0.032,
  },
  'gpt-from-scratch': {
    plateNumber: '06',
    image: '/assets/plates/gpt-from-scratch.webp',
    depthImage: '/assets/plates/gpt-from-scratch_depth.webp',
    alt: 'Stacked optical glass prism tensor lattice floating over a brushed dark plinth refracting electric cobalt attention caustics',
    depthStrength: 0.03,
  },
};
