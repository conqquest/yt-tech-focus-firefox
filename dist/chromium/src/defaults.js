(function (root) {
  'use strict';

  const DEFAULT_SETTINGS = {
    enabled: true,
    focusMode: 'filter', // 'filter' (tech-only feeds) | 'zen' (hide home & sidebar completely)
    filterHome: true,
    filterSearch: true,
    filterSidebar: true,
    hideShorts: true,
    hideComments: true,
    hideEndscreens: true,
    hideClutterShelves: true,
    redirectHomeToTech: false,
    watchGuard: false,
    showTopicBar: true,
    customAllowKeywords: [],
    customAllowChannels: [],
    customBlockKeywords: []
  };

  const TECH_TOPICS = [
    { label: 'Systems & C/C++/Rust', query: 'systems programming rust c++ operating systems kernel' },
    { label: 'Web & JS/TS', query: 'software engineering typescript javascript web architecture' },
    { label: 'Python & AI/ML', query: 'machine learning deep learning python llm engineering' },
    { label: 'DevOps & Cloud', query: 'devops kubernetes docker terraform cloud architecture' },
    { label: 'Linux & Neovim', query: 'linux terminal neovim bash developer workflow' },
    { label: 'System Design', query: 'system design distributed systems databases backend engineering' },
    { label: 'CS & Algorithms', query: 'computer science algorithms data structures mit lecture' },
    { label: 'Cybersecurity', query: 'cybersecurity reverse engineering binary exploitation infosec' },
    { label: 'Hardware & Embedded', query: 'embedded systems fpga pcb microcontroller electronics engineering' }
  ];

  // High-confidence engineering, CS, and programming terms (+3 each)
  const STRONG_TECH_KEYWORDS = [
    // Languages & runtimes
    'programming', 'software engineering', 'software engineer', 'computer science',
    'typescript', 'javascript', 'ecmascript', 'nodejs', 'node.js', 'deno', 'bun',
    'rustlang', 'cargo', 'borrow checker', 'golang', 'c++', 'cpp', 'clang', 'gcc',
    'python', 'pytorch', 'tensorflow', 'scikit-learn', 'pandas', 'numpy', 'fastapi', 'django', 'flask',
    'c#', 'dotnet', '.net', 'java', 'kotlin', 'scala', 'haskell', 'ocaml', 'elixir', 'erlang',
    'zig', 'ziglang', 'swift', 'objective-c', 'assembly', 'x86', 'arm64', 'risc-v', 'riscv',
    'webassembly', 'wasm', 'llvm', 'mlir',

    // CS / Systems / Architecture
    'system design', 'distributed systems', 'operating system', 'linux kernel', 'kernel dev',
    'compiler', 'interpreter', 'transpiler', 'lexer', 'parser', 'abstract syntax tree',
    'data structures', 'algorithm', 'algorithms', 'leetcode', 'dynamic programming', 'big o',
    'concurrency', 'multithreading', 'async await', 'mutex', 'lock-free', 'memory allocator',
    'garbage collection', 'virtual memory', 'page table', 'syscall', 'ebpf',
    'database internals', 'b-tree', 'lsm tree', 'raft consensus', 'paxos', 'acid transactions',
    'postgresql', 'postgres', 'sqlite', 'mysql', 'mongodb', 'redis', 'kafka', 'clickhouse',
    'microservices', 'event driven', 'message queue', 'grpc', 'protobuf', 'graphql', 'rest api',

    // Web & Frameworks
    'react', 'nextjs', 'next.js', 'svelte', 'vuejs', 'vue.js', 'angular', 'solidjs', 'astro',
    'html', 'css', 'tailwind', 'dom', 'webgpu', 'webgl', 'glsl', 'wgsl', 'vulkan', 'opengl',
    'ray tracing', 'raytracing', 'shader', 'game engine', 'physics engine',

    // DevOps / Cloud / Infra / Linux
    'devops', 'devsecops', 'sre', 'site reliability', 'kubernetes', 'k8s', 'docker', 'containerd',
    'terraform', 'opentofu', 'ansible', 'pulumi', 'helm', 'ci/cd', 'github actions', 'gitlab ci',
    'aws', 'amazon web services', 'azure', 'google cloud', 'gcp', 'cloudflare workers',
    'nginx', 'envoy', 'caddy', 'traefik', 'prometheus', 'grafana', 'opentelemetry',
    'linux', 'ubuntu', 'debian', 'arch linux', 'nixos', 'nix', 'fedora', 'systemd',
    'bash', 'zsh', 'shell script', 'neovim', 'vim', 'emacs', 'tmux', 'git', 'github',

    // AI / ML / Data / Math
    'machine learning', 'deep learning', 'neural network', 'transformer architecture',
    'attention mechanism', 'backpropagation', 'gradient descent', 'reinforcement learning',
    'computer vision', 'fine-tuning', 'fine tuning', 'rag', 'vector database', 'embeddings',
    'llm', 'large language model', 'cuda', 'triton', 'quantization', 'inference engine',
    'linear algebra', 'discrete math', 'cryptography', 'zero knowledge', 'zk-snark',

    // Security
    'cybersecurity', 'infosec', 'pentesting', 'penetration testing', 'reverse engineering',
    'binary exploitation', 'buffer overflow', 'ctf', 'vulnerability', 'cve', 'oauth', 'jwt', 'tls',

    // Hardware / Electrical / Mechanical / Aerospace Engineering
    'embedded systems', 'microcontroller', 'stm32', 'esp32', 'arduino', 'raspberry pi',
    'fpga', 'verilog', 'systemverilog', 'vhdl', 'asic', 'pcb design', 'kicad', 'altium',
    'oscilloscope', 'logic analyzer', 'soldering', 'electronics engineering', 'electrical engineering',
    'mechanical engineering', 'aerospace engineering', 'robotics', 'ros2', 'kinematics', 'pid controller',
    'cad', 'solidworks', 'freecad', 'finite element', 'cfd', 'thermodynamics', 'semiconductor', 'transistor',

    // Conferences & Courses
    'cppcon', 'kubecon', 'defcon', 'usenix', 'strangeloop', 'gophercon', 'rustconf',
    'cs50', 'mit ocw', 'opencourseware', 'stanford cs', 'code review', 'unit testing', 'tdd'
  ];

  // Supporting coding/engineering context words (+1.5 each)
  const MEDIUM_TECH_KEYWORDS = [
    'code', 'coding', 'coder', 'developer', 'dev', 'engineer', 'engineering',
    'software', 'backend', 'frontend', 'fullstack', 'full stack', 'full-stack',
    'api', 'sdk', 'cli', 'terminal', 'command line', 'debugger', 'debugging', 'profiler',
    'benchmark', 'latency', 'throughput', 'scalability', 'caching', 'load balancer',
    'sharding', 'replication', 'indexing', 'query', 'schema', 'migration',
    'framework', 'library', 'package manager', 'open source', 'opensource', 'repo', 'repository',
    'refactor', 'refactoring', 'architecture', 'design pattern', 'dependency injection',
    'server', 'homelab', 'self-hosted', 'self hosted', 'proxmox', 'virtualization', 'hypervisor',
    'networking', 'tcp', 'udp', 'dns', 'http', 'https', 'ssh', 'vpn', 'wireguard', 'bgp',
    'hardware', 'cpu', 'gpu', 'fp32', 'cache line', 'simd', 'pipeline', 'instruction set',
    'math', 'mathematics', 'calculus', 'probability', 'statistics', 'graph theory',
    'tutorial', 'crash course', 'from scratch', 'under the hood', 'how it works', 'deep dive',
    'hackathon', 'tech stack', 'tech talk', 'keynote', 'lecture', 'course', 'build a'
  ];

  // Well-known tech, coding, CS, and engineering channels (+4.5 each)
  const KNOWN_TECH_CHANNELS = [
    'fireship', 'theprimeagen', 'theprimetime', 'low level', 'low level learning',
    'tsoding', 'tsoding daily', '3blue1brown', 'computerphile', 'ben eater',
    'sebastian lague', 'liveoverflow', 'networkchuck', 'john hammond',
    'hussein nasser', 'bytebytego', 'neetcode', 'neetcodeio',
    'traversy media', 'kevin powell', 'theo', 't3.gg', 'mit opencourseware',
    'stanford online', 'cs50', 'harvard cs50', 'freecodecamp', 'freecodecamp.org',
    'branch education', 'asianometry', 'jeff geerling', 'greatscott!', 'electroboom',
    'eevblog', 'andrej karpathy', 'yannic kilcher', 'two minute papers',
    'arjancodes', 'core dumped', 'javidx9', 'the cherno', 'casey muratori',
    'jonathan blow', 'dreams of code', 'no boilerplate', "let's get rusty",
    'chris titus tech', 'learn linux tv', 'distrotube', 'devaslife',
    'web dev simplified', 'jack herrington', 'anthonygg', 'practical engineering',
    'real engineering', 'stuff made here', 'applied science', 'sam zeloof',
    'the coding train', 'reducibles', 'polylog', 'level1techs', 'craft computing',
    'hardware haven', 'christian lempa', 'techno tim', 'awesome open source',
    'beyond fireship', 'cppweekly', 'jason turner', 'codeaesthetic', 'coderized',
    'continuous delivery', 'dave farley', 'molly rocket', 'acerola', 'two swap',
    'veritasium', 'steve mould', 'smartereveryday', 'kelsey hightower',
    'systems design fight club', 'jordan has no life', 'alex ziskind', 'bro code',
    'techworld with nana', 'kodekloud', 'devops toolkit', 'viktor farcic',
    'marc lou', 'matt pocock', 'total typescript', 'josh w comeau',
    'syntax', 'wes bos', 'prime reacts', 'laurie wired', 'stacksmashing',
    'pwn function', 'david bombal', 'ippsec', 'mental outlaw', 'eric murphy',
    'brodie robertson', 'typecraft', 'tj devries', 'vimjoyer', 'librephoenix',
    'mitcsail', 'cmu database group', 'andy pavlo', 'goto conferences', 'ndc conferences'
  ];

  // Entertainment / distraction terms (-4 each)
  const DISTRACTION_KEYWORDS = [
    'prank', 'pranks', 'reacts to', 'reaction video', 'try not to laugh',
    'mukbang', 'asmr', 'gossip', 'celebrity', 'kardashian', 'paparazzi',
    'drama', 'beef', 'exposed', 'cancelled', 'tier list', 'unboxing haul',
    'house tour', 'morning routine', 'day in my life vlog', 'get ready with me', 'grwm',
    'fortnite', 'valorant', 'minecraft', 'roblox', 'gta 5', 'gta v', 'gta 6',
    'call of duty', 'warzone', 'apex legends', 'league of legends', 'elden ring',
    'fifa', 'fc 25', 'fc 26', 'nba 2k', 'genshin impact', 'pokemon', 'brawl stars',
    'gameplay', 'walkthrough part', 'playthrough', 'speedrun', 'boss fight', 'pvp',
    'highlights', 'goals and assists', 'match highlights', 'ufc', 'wwe', 'boxing',
    'official music video', 'official audio', 'lyric video', 'full album', 'concert live',
    'trailer', 'movie recap', 'ending explained', 'horoscope', 'zodiac', 'manifestation',
    'memecoin', '100x crypto', 'get rich quick', 'dropshipping', 'andrew tate',
    '#shorts', 'tiktok compilation', 'funny moments', 'fails compilation'
  ];

  const exportsObj = {
    DEFAULT_SETTINGS,
    TECH_TOPICS,
    STRONG_TECH_KEYWORDS,
    MEDIUM_TECH_KEYWORDS,
    KNOWN_TECH_CHANNELS,
    DISTRACTION_KEYWORDS
  };

  root.TechTubeDefaults = exportsObj;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
