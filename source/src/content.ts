export type Vec3 = [number, number, number];

export interface Control { id: string; label: string }
export interface Step {
  title: string;
  body: string;
  /** Where the visitor stands, in lot space: x right, z into the lot is negative. */
  at: [number, number];
  look: Vec3;
  controls?: Control[];
  hint?: string;
}
export interface Lot {
  id: string;
  name: string;
  line: string;
  colour: string;
  /** Text colour that is readable on `colour`. */
  on: string;
  status: string;
  tech: string;
  links: { label: string; href: string }[];
  steps: Step[];
}

export const PERSON = {
  name: 'Akhil Sai Koppanatham',
  intro: 'Twelve apps on one street. Walk into a lot and each stop on its path shows the next step of using that app.',
  github: 'https://github.com/askakhil',
};

export const LOTS: Lot[] = [
  {
    id: 'openshelf', name: 'OpenShelf', colour: '#6c3fc4', on: '#ffffff',
    line: 'Drag a file, tap a key, drop it on a wheel.',
    status: 'Released. Open source by Manan Santoki; I maintain a fork with one added feature.',
    tech: 'Swift, macOS',
    links: [
      { label: 'My fork on GitHub', href: 'https://github.com/askakhil/OpenShelf' },
      { label: 'OpenShelf website', href: 'https://openshelf.space' },
    ],
    steps: [
      { title: 'Start dragging any file', at: [0, -7], look: [-1.4, 2.6, -18],
        body: 'Pick up a file in Finder, on the desktop or in another app, and keep holding it. Nothing has opened yet.' },
      { title: 'Tap a key while you hold it', at: [0.6, -9.5], look: [0.6, 3.1, -19],
        body: 'A wheel opens under the pointer. The key decides which wheel you get.',
        controls: [{ id: 'convert', label: 'Shift: Convert' }, { id: 'tools', label: 'Shift + Option: Tools' }, { id: 'actions', label: 'Control: Actions' }] },
      { title: 'Move onto a wedge and let go', at: [1.4, -11], look: [1, 3.2, -19],
        body: 'Each wedge does one job. Choose a format here, or click a wedge on the wheel.',
        controls: [{ id: 'PNG', label: 'PNG' }, { id: 'JPG', label: 'JPG' }, { id: 'PDF', label: 'PDF' }, { id: 'WEBP', label: 'WEBP' }] },
      { title: 'The new file lands beside the original', at: [-0.8, -10.2], look: [-3.4, 1.9, -18.6],
        body: 'The conversion runs on your Mac and nothing is uploaded. The original file stays as it was.' },
      { title: 'What I added: New File in Finder', at: [7.2, -10.4], look: [9.4, 2.5, -18],
        body: 'My fork adds a menu Finder is missing. Right-click in a folder and choose the kind of file to create there.' },
    ],
  },
  {
    id: 'wallwake', name: 'Wallwake', colour: '#1d5fd1', on: '#ffffff',
    line: 'Keeps a plugged-in Mac awake and shows which app is doing it.',
    status: 'Early version. The core works; a settings window and signed release are still to come.',
    tech: 'Swift 6, macOS 14+',
    links: [{ label: 'Wallwake on GitHub', href: 'https://github.com/askakhil/wallwake' }],
    steps: [
      { title: 'Plugged in, it stays awake', at: [0, -7], look: [0, 2.4, -17],
        body: 'While the charger is connected, Wallwake stops both the Mac and its display from sleeping, so the screen never locks in the middle of a long job.' },
      { title: 'See who is keeping it awake', at: [-1.6, -9.8], look: [-2.2, 2.2, -17],
        body: 'A small pill beside the Dock shows the icon of every app holding the Mac awake. macOS has no such indicator.' },
      { title: 'Pull the plug', at: [4.6, -9], look: [2.4, 1.7, -16],
        body: 'Wallwake lets go within a second of losing power, and the Mac sleeps and locks as usual.',
        controls: [{ id: 'plug', label: 'Plug in' }, { id: 'unplug', label: 'Unplug' }] },
      { title: 'Close the lid and keep working', at: [0.4, -9.6], look: [0, 1.9, -17],
        body: 'Lid-closed mode is optional. It keeps the Mac running while shut, plugged in or on battery down to 5%.',
        controls: [{ id: 'lid-close', label: 'Close the lid' }, { id: 'lid-open', label: 'Open the lid' }] },
      { title: 'Live numbers next to the Dock', at: [2, -9.6], look: [2.2, 2.2, -17],
        body: 'A second pill shows power, battery, network, CPU, GPU, memory and temperature every second. Choose which ones appear and in what order. These are sample readings.' },
    ],
  },
  {
    id: 'better-xr', name: 'Better XR', colour: '#0f8a5b', on: '#ffffff',
    line: 'Mac screens that stay put in the room, seen through glasses.',
    status: 'Working prototype for VITURE Beast glasses.',
    tech: 'Swift, iOS, head tracking',
    links: [],
    steps: [
      { title: 'Put the glasses on', at: [0, -0.6], look: [1.6, 1.9, -8],
        body: 'The glasses plug into a Mac by USB-C and report which way your head points about 400 times a second. The next stop is behind the lenses.' },
      { title: 'Anchored: screens stay in the room', at: [0, -12], look: [0, 2.3, -20],
        body: 'Drag to look left and right. The screens hold their place, the way real monitors would.',
        controls: [{ id: 'anchored', label: 'Anchored' }, { id: 'follow', label: 'Smooth follow' }, { id: 'locked', label: 'Head locked' }] },
      { title: 'Smooth follow: they drift back to you', at: [0, -12.6], look: [0, 2.3, -20],
        body: 'Look a few degrees either way and nothing moves. Look further and the screens swing round until they are in front of you again.',
        controls: [{ id: 'anchored', label: 'Anchored' }, { id: 'follow', label: 'Smooth follow' }, { id: 'locked', label: 'Head locked' }] },
      { title: 'The phone is the pointer', at: [0, -13.2], look: [0.8, 2.1, -20],
        body: 'An iPhone app works as a trackpad and an air mouse. Look around: the beam lands wherever you aim.' },
    ],
  },
  {
    id: 'whereabouts', name: 'Whereabouts', colour: '#0a7f8c', on: '#ffffff',
    line: 'Note where you put things. Find them again later.',
    status: 'Prototype for iPhone Pro models with LiDAR. You type today; talking to it is planned.',
    tech: 'Swift, RoomPlan, ARKit',
    links: [],
    steps: [
      { title: 'Scan the room once', at: [0, -8], look: [0.6, 1.7, -18],
        body: 'Walk round with the phone. Its depth sensor measures the walls and furniture and recognises what each piece is.',
        controls: [{ id: 'scan', label: 'Scan again' }] },
      { title: 'Write where you put something', at: [-2.4, -10], look: [0.3, 2.1, -18],
        body: 'Type a normal sentence. The app picks out the item, the furniture and how the two relate: under, on, inside or next to.',
        controls: [{ id: 'keys', label: '“My keys are under the table”' }, { id: 'book', label: '“The book is on the sofa”' }, { id: 'passport', label: '“My passport is inside the cabinet”' }] },
      { title: 'Find it again later', at: [2.2, -10], look: [0.9, 1.2, -18],
        body: 'The phone recognises the room, says which way to go, and draws a trail to the spot.',
        controls: [{ id: 'find-keys', label: 'Where are my keys?' }, { id: 'find-book', label: 'Where is the book?' }, { id: 'find-passport', label: 'Where is my passport?' }] },
      { title: 'Check the whole room at a glance', at: [6.4, -8.6], look: [8.2, 1.4, -13],
        body: 'Every scanned room is kept as a small 3D model with a pin for each thing you have saved.' },
    ],
  },
  {
    id: 'spar', name: 'Spar', colour: '#7c1f52', on: '#ffffff',
    line: 'Your body is the controller for a fighting game.',
    status: 'Body tracking and the TV view run on an iPhone. The fighting game itself comes next.',
    tech: 'Swift, ARKit, Vision',
    links: [],
    steps: [
      { title: 'Stand the phone up and step back', at: [0, -7], look: [-1.2, 1.9, -17],
        body: 'Two or three metres away is enough. There is no controller, headset or extra camera.' },
      { title: 'It finds your joints', at: [-1.8, -9.4], look: [-1.4, 1.9, -17],
        body: 'The phone tracks your body as you move. One method finds about 91 joints in 3D; the other finds 17 but sees a wider area.',
        controls: [{ id: 'arkit', label: '91 joints in 3D' }, { id: 'vision', label: '17 joints, wider view' }] },
      { title: 'Watch it on the TV', at: [2.4, -9.4], look: [3.6, 2.5, -19],
        body: 'The phone sends the picture over Wi-Fi to any browser, mirrored so that your left is on the left.' },
      { title: 'Next: throw a punch', at: [0.6, -8.6], look: [2.4, 2.4, -19],
        body: 'Planned. Your moves will drive a 3D fighter, then matches between friends in different homes.',
        controls: [{ id: 'punch', label: 'Punch' }, { id: 'kick', label: 'Kick' }, { id: 'guard', label: 'Guard' }] },
    ],
  },
  {
    id: 'slingshot', name: 'Slingshot Squad', colour: '#8a5526', on: '#ffffff',
    line: 'Aim a slingshot by tilting a PS5 controller.',
    status: 'Early. Reading the controller is built; the slingshot world here shows where it is going.',
    tech: 'Swift, SceneKit, iPhone and Mac',
    links: [],
    steps: [
      { title: 'Tilt the controller to aim', at: [-1, -5.2], look: [-0.5, 1.9, -15],
        body: 'The controller’s motion sensor steers the shot.',
        controls: [{ id: 'aim-left', label: 'Tilt left' }, { id: 'aim-centre', label: 'Level' }, { id: 'aim-right', label: 'Tilt right' }] },
      { title: 'Pull the trigger for power', at: [3.4, -8.6], look: [0.2, 2.1, -14.5],
        body: 'The further you pull R2, the further the sling stretches.',
        controls: [{ id: 'p30', label: '30%' }, { id: 'p65', label: '65%' }, { id: 'p100', label: '100%' }] },
      { title: 'Let go', at: [4.2, -8.4], look: [0.2, 2.1, -20],
        body: 'Planned: the bird carries a friend’s face, cropped from a photo, and knocks down the tower.',
        controls: [{ id: 'launch', label: 'Launch' }, { id: 'rebuild', label: 'Rebuild the tower' }] },
    ],
  },
  {
    id: 'cadastra', name: 'Cadastra', colour: '#e0247c', on: '#ffffff',
    line: 'Reads a scanned land survey and redraws it as clean lines.',
    status: 'Research project. The untuned model is still the best single reader.',
    tech: 'Python, vision-language model, MLX',
    links: [],
    steps: [
      { title: 'A scan is only a picture', at: [0, -7.5], look: [0, 3.6, -20],
        body: 'Survey plats record lot lines, lengths and bearings. Once scanned, all of that is grey pixels a mapping program cannot use. This one is a made-up example.' },
      { title: 'Cut it into tiles', at: [-1, -9], look: [-0.5, 3.6, -20],
        body: 'A whole sheet is too much for the model to read in one go, so it is split into tiles.' },
      { title: 'Read each tile, write it as lines', at: [0.8, -10.4], look: [0.5, 3.6, -20],
        body: 'The model looks at a tile and writes a vector drawing of it. Each tile turns over when it is done. This replay is simulated.',
        controls: [{ id: 'replay', label: 'Read the sheet again' }] },
      { title: 'Check whether training helped', at: [6.2, -9.5], look: [9.3, 2.4, -17.5],
        body: 'Line score on 119 unseen tiles, higher is better. My fine-tuned model scored worse alone, but using its output only when the file is valid beat the original.' },
    ],
  },
  {
    id: 'signal', name: 'Signal Predictor', colour: '#f0b400', on: '#1b2440',
    line: 'Learns a traffic light from your drives and counts down to green.',
    status: 'Live. The first app in Faraday, my free apps for the car browser.',
    tech: 'Next.js, TypeScript, GPS',
    links: [
      { label: 'Open the live app', href: 'https://tesla-signal-app.vercel.app' },
      { label: 'Signal Predictor on GitHub', href: 'https://github.com/askakhil/tesla-signal-app' },
      { label: 'Faraday on GitHub', href: 'https://github.com/askakhil/faraday-website' },
    ],
    steps: [
      { title: 'Drive with the page open', at: [-3.5, -5.5], look: [0.5, 2.2, -15],
        body: 'The car browser shares its location. When you wait at a light for more than four seconds, the app logs the stop and the moment you move off.' },
      { title: 'Each green becomes a peg', at: [3.2, -8.5], look: [5.6, 0.6, -14.5],
        body: 'The ring is one full cycle of the light. Every time you moved off, a peg goes in at that point of the cycle.' },
      { title: 'Find the cycle that lines them up', at: [4.4, -9.6], look: [5.6, 0.4, -14.5],
        body: 'Try each length. A wrong guess scatters the pegs; the right one bunches them together. The app tries 16 lengths and keeps the tightest, with a small penalty for short ones.',
        controls: [{ id: '60', label: '60 s' }, { id: '75', label: '75 s' }, { id: '90', label: '90 s' }, { id: '110', label: '110 s' }] },
      { title: 'Count down to green', at: [-1.6, -8.4], look: [-0.4, 4, -22],
        body: 'With three or more stops logged, the next drive gets a countdown. This sign runs the app’s own prediction code against the light beside it. Lights triggered by sensors cannot be predicted this way.' },
    ],
  },
  {
    id: 'soc', name: 'Charge Planner', colour: '#d0342c', on: '#ffffff',
    line: 'Plans a week of driving and charging for a Tesla.',
    status: 'Working personal tool.',
    tech: 'Next.js, TypeScript, Tesla Fleet API',
    links: [{ label: 'Charge Planner on GitHub', href: 'https://github.com/askakhil/tesla-soc-planner' }],
    steps: [
      { title: 'A week of driving, one battery per day', at: [0, -7], look: [0, 2.7, -18],
        body: 'Each column shows the charge left at the end of the day. With no charging planned, this sample week runs out before the weekend.' },
      { title: 'Pin today’s real charge', at: [0, -6.6], look: [-0.4, 2.6, -18],
        body: 'Set the percentage the car shows now. Earlier days freeze, and everything after is worked out from that number.',
        controls: [{ id: 'pin-50', label: 'Set 50%' }, { id: 'pin-70', label: 'Set 70%' }] },
      { title: 'Drop in charging sessions', at: [0.6, -7], look: [-0.6, 2.6, -18],
        body: 'Add a session to a day and every later day fills up. Free workplace charging comes first, so paid charging stays low.',
        controls: [{ id: 'd2', label: 'Wed' }, { id: 'd3', label: 'Thu' }, { id: 'd4', label: 'Fri' }, { id: 'd5', label: 'Sat' }] },
      { title: 'Compare saved plans', at: [2, -7], look: [-0.4, 2.6, -18],
        body: 'Save a plan as a snapshot, try another, and switch back. Undo and redo cover the small changes.',
        controls: [{ id: 'snap-a', label: 'One long charge' }, { id: 'snap-b', label: 'Three short ones' }] },
    ],
  },
  {
    id: 'msonic', name: 'msonic', colour: '#e8690b', on: '#1b2440',
    line: 'Makes phone-recorded dialogue sound like it belongs in the scene.',
    status: 'First version works on a local machine.',
    tech: 'Next.js, FastAPI, Pedalboard',
    links: [{ label: 'msonic on GitHub', href: 'https://github.com/askakhil/msonic' }],
    steps: [
      { title: 'Drop in a phone recording', at: [0, -6.5], look: [0, 2.2, -17],
        body: 'The coloured bars are speech. The grey is everything the phone also picked up: hiss, wind and low rumble.' },
      { title: 'Clear the noise', at: [-3.4, -9.4], look: [-2.4, 2, -17],
        body: 'Cleanup lowers the hiss and wind. Rumble cut removes the low boom that hides words.' },
      { title: 'Even out the voice', at: [0, -9.6], look: [0, 2.1, -17],
        body: 'Quiet words come up, loud ones come down, and harsh S sounds soften.' },
      { title: 'Pick a look, then compare', at: [3.4, -9.4], look: [1.8, 2.1, -17],
        body: 'Presets work like colour filters for sound. The bars use the real preset amounts; the waveform is an illustration.',
        controls: [{ id: 'original', label: 'Original' }, { id: 'clean', label: 'Clean Dialogue' }, { id: 'spy', label: 'Marvel Spy' }, { id: 'night', label: 'Outdoor Night' }] },
    ],
  },
  {
    id: 'goals', name: 'Goals AI', colour: '#55661a', on: '#ffffff',
    line: 'Sorts what reaches you by what you are trying to do.',
    status: 'Working demo with a sample inbox. Email and Slack connections are planned.',
    tech: 'TypeScript, Node.js, LLM',
    links: [],
    steps: [
      { title: 'Say what matters to you', at: [0, -7], look: [0, 2.2, -17],
        body: 'Talk or type for a minute. The app turns it into a short list of goals, including things you want to avoid.' },
      { title: 'Everything arrives at once', at: [-2.4, -9], look: [0.6, 2.6, -17],
        body: 'An ordinary inbox puts the newest message first, whether it matters or not.' },
      { title: 'Let your goals do the sorting', at: [1, -9.4], look: [1, 2.6, -17],
        body: 'Each message is scored by how much it helps a goal. Change the goal and watch the order change.',
        controls: [{ id: 'career', label: 'Career' }, { id: 'health', label: 'Health' }, { id: 'learning', label: 'Learning' }] },
      { title: 'Ask why it is first', at: [3.6, -9.4], look: [2.6, 2.8, -17],
        body: 'Every score comes with the goal it matched, how sure the app is, and what to do next.' },
    ],
  },
  {
    id: 'airpods', name: 'AirPods Gestures', colour: '#ffffff', on: '#1b2440',
    line: 'Flick your head to move a window on your Mac.',
    status: 'Planned. Nothing is built yet.',
    tech: 'Swift, headphone motion',
    links: [],
    steps: [
      { title: 'This lot is only staked out', at: [0, -5.5], look: [0, 2.4, -16],
        body: 'White paint marks work that is proposed. This Mac app has a plan but no code yet, so what you see here is the idea.' },
      { title: 'Flick your head, move a window', at: [-0.6, -8.6], look: [0.6, 2.5, -17],
        body: 'AirPods already sense head motion. A quick flick would run one common action, with no camera involved.',
        controls: [{ id: 'left', label: 'Flick left' }, { id: 'right', label: 'Flick right' }, { id: 'up', label: 'Flick up' }] },
      { title: 'Looking around must not trigger it', at: [1.4, -9.4], look: [0.6, 2.5, -17],
        body: 'A flick is fast and comes straight back. Turning slowly to another screen should do nothing. Try both.',
        controls: [{ id: 'slow', label: 'Turn slowly' }, { id: 'left', label: 'Flick left' }] },
    ],
  },
];
