export default {
  id: 'f7', title: '16A, bathroom and hall',
  lines: [
    { id: 'LIGHT', label: 'the light', kind: 'lamp' },
    { id: 'FLOOR', label: 'floor', kind: 'floor' },
    { id: 'WALLS', label: 'walls', kind: 'walls' },
    { id: 'WARDROBE', label: 'wardrobe', kind: 'prop' },
    { id: 'HATBOX', label: 'hatbox', kind: 'item' },
    { id: 'HANDS', label: 'your hands', kind: 'hands' },
    { id: 'YOU', kind: 'you' },
    { id: 'DOOR', label: 'the door you came in by', kind: 'door' },
    { id: 'CURTAINS', label: 'curtains', kind: 'prop' },
    { id: 'IT', kind: 'it' },
    { id: 'STEPLADDER', label: 'stepladder', kind: 'prop' },
    { id: 'BATHPANEL', label: 'bath panel', kind: 'prop' },
  ],
  marked: ['HATBOX'],
  // landing, crate and exit all belong to THE DOOR YOU CAME IN BY
  zones: { room: { floor: 'FLOOR' }, top: { floor: 'WARDROBE' }, landing: { floor: 'DOOR' } },
  edges: [['room', 'top', { real: ['STEPLADDER'] }], ['room', 'landing', {}]],
  lights: { LIGHT: ['room', 'top', 'landing'] },
  items: { HATBOX: 'top' },
  entry: 'room', exit: 'landing',
  itAnchor: [1.2, 0, 2.4], // beside the crate
  target: { sorts: 3, huntFree: true },
  geometry: [],
};
