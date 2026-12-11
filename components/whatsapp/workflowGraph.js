/**
 * The automation builder edits a tree of "lanes" (ordered steps); branch steps hold two
 * child lanes that rejoin the main lane afterwards. The backend stores a node graph
 * ({ start, nodes[] } with next / on_true / on_false / on_event / on_timeout links).
 * These pure helpers convert between the two.
 */

const emptyMessage = () => ({ template_name: '', language: 'en', parameters: [] });

export const BRANCHING = {
  condition: ['on_true', 'on_false'],
  wait_for_event: ['on_event', 'on_timeout'],
};

export const STEP_TYPES = [
  { type: 'send_template', label: 'Send template', hint: 'An approved template; works any time.' },
  { type: 'send_text', label: 'Send text', hint: 'Free text; only sent inside the 24-hour reply window.' },
  { type: 'wait', label: 'Wait', hint: 'Pause for a duration or until a time of day.' },
  { type: 'wait_for_event', label: 'Wait for reply / click / booking', hint: 'Branch on whether it happens in time.' },
  { type: 'condition', label: 'If / else', hint: 'Branch on contact, lead, visit or WhatsApp data.' },
  { type: 'update_lead', label: 'Update lead', hint: 'Change the lead status.' },
  { type: 'tag_contact', label: 'Tag contact', hint: 'Add or remove inbox tags.' },
  { type: 'notify_staff', label: 'Notify staff', hint: 'Alert the assigned staff member in the admin.' },
  { type: 'enroll_workflow', label: 'Start another automation', hint: 'Hand the contact to another flow.' },
  { type: 'end', label: 'End', hint: 'Stop here.' },
];

let counter = 0;
export const newId = (type) => `${type.slice(0, 12)}_${Date.now().toString(36)}${(counter++).toString(36)}`.slice(0, 40);

export function newStep(type) {
  const base = { id: newId(type), type };
  switch (type) {
    case 'send_template': return { ...base, message: emptyMessage() };
    case 'send_text': return { ...base, text: '' };
    case 'wait': return { ...base, mode: 'duration', hours: 24, minutes: 0, at: '' };
    case 'wait_for_event': return { ...base, event: 'reply', timeout_hours: 48, lanes: [[], []] };
    case 'condition': return { ...base, filter: { op: 'and', rules: [] }, lanes: [[], []] };
    case 'update_lead': return { ...base, status: 'CONTACTED' };
    case 'tag_contact': return { ...base, add: [], remove: [] };
    case 'notify_staff': return { ...base, message: '' };
    case 'enroll_workflow': return { ...base, workflow_id: '' };
    default: return base;
  }
}

/** Tree → graph. `after` is where a lane continues when it runs out (the parent's next step). */
export function toDefinition(lane) {
  const nodes = [];
  const walk = (steps, after) => {
    steps.forEach((step, index) => {
      const next = index + 1 < steps.length ? steps[index + 1].id : after;
      const { lanes, ...fields } = step;
      const node = { ...fields };
      if (node.type === 'wait') {
        node.hours = Number(node.hours) || 0;
        node.minutes = Number(node.minutes) || 0;
        if (node.mode !== 'until_time') delete node.at;
      }
      if (node.type === 'wait_for_event') node.timeout_hours = Number(node.timeout_hours) || 1;
      if (node.type === 'update_lead' && !node.status) delete node.status;
      if (BRANCHING[node.type]) {
        const [first, second] = BRANCHING[node.type];
        node[first] = lanes[0][0]?.id || next || undefined;
        node[second] = lanes[1][0]?.id || next || undefined;
        walk(lanes[0], next);
        walk(lanes[1], next);
      } else if (node.type !== 'end') {
        node.next = next || undefined;
      }
      Object.keys(node).forEach((k) => node[k] === undefined && delete node[k]);
      nodes.push(node);
    });
  };
  walk(lane, null);
  return { start: lane[0]?.id, nodes };
}

const targets = (node) => (BRANCHING[node.type] || ['next']).map((k) => node[k]).filter(Boolean);

function reachable(byId, from) {
  const seen = [];
  const queue = from ? [from] : [];
  while (queue.length) {
    const id = queue.shift();
    if (seen.includes(id) || !byId[id]) continue;
    seen.push(id);
    queue.push(...targets(byId[id]));
  }
  return seen;
}

/** Graph → tree. Branches rejoin at the first step both sides reach. */
export function fromDefinition(definition) {
  const byId = Object.fromEntries((definition?.nodes || []).map((n) => [n.id, n]));
  const placed = new Set();
  const lane = (from, stops) => {
    const steps = [];
    let id = from;
    while (id && byId[id] && !stops.includes(id) && !placed.has(id)) {
      placed.add(id);
      const node = byId[id];
      const step = { ...node };
      if (BRANCHING[node.type]) {
        const [first, second] = BRANCHING[node.type];
        const fromFirst = reachable(byId, node[first]);
        const merge = reachable(byId, node[second]).find((n) => fromFirst.includes(n)) || null;
        const inner = merge ? [...stops, merge] : stops;
        step.lanes = [lane(node[first], inner), lane(node[second], inner)];
        delete step[first];
        delete step[second];
        id = merge;
      } else {
        id = node.next;
      }
      delete step.next;
      if (step.type === 'wait') step.at = step.at || '';
      steps.push(step);
    }
    return steps;
  };
  return lane(definition?.start, []);
}

/** Every step in a tree, depth-first. */
export const allSteps = (steps) => steps.flatMap((s) => [s, ...(s.lanes || []).flatMap(allSteps)]);

/** Immutable update of the step with `id` anywhere in the tree (`fn` returns the new step or null to delete). */
export function updateStep(steps, id, fn) {
  return steps.flatMap((step) => {
    if (step.id === id) {
      const next = fn(step);
      return next ? [next] : [];
    }
    return [step.lanes ? { ...step, lanes: step.lanes.map((l) => updateStep(l, id, fn)) } : step];
  });
}

const send = () => newStep('send_template');
const wait = (hours) => ({ ...newStep('wait'), hours });
const waitFor = (event, timeout, onEvent, onTimeout) => ({ ...newStep('wait_for_event'), event, timeout_hours: timeout, lanes: [onEvent, onTimeout] });
const notify = (message) => ({ ...newStep('notify_staff'), message });

/** Starter flows. Templates are left blank: pick an approved one for each send step. */
export const STARTERS = [
  {
    key: 'lead_nurture', name: '15-day lead nurture',
    description: 'Messages on days 0, 1, 3, 7, 10 and 15 after a lead arrives. Stops when they book or convert; pauses for staff when they reply.',
    build: () => ({
      trigger: { event: 'lead.created' },
      settings: { reentry: 'once_per_contact', exit_goals: ['appointment_booked', 'lead_converted'], on_reply: 'pause', respect_quiet_hours: true, send_window_hours: 24 },
      steps: [send(), wait(24), send(), wait(48), send(), wait(96), send(), wait(72), send(), wait(120), send()],
    }),
  },
  {
    key: 'review_request', name: 'Review request after a visit',
    description: 'Asks for a review 2 hours after a completed visit, with one reminder if the link is not clicked within 2 days.',
    build: () => ({
      trigger: { event: 'appointment.completed' },
      settings: { reentry: 'once_per_trigger', exit_goals: ['review_received'], on_reply: 'continue', respect_quiet_hours: true, send_window_hours: 24 },
      steps: [wait(2), send(), waitFor('click', 48, [newStep('end')], [send()])],
    }),
  },
  {
    key: 'no_show', name: 'No-show recovery',
    description: 'Offers to rebook after a missed appointment; tells staff if they have not booked within 3 days.',
    build: () => ({
      trigger: { event: 'appointment.no_show' },
      settings: { reentry: 'once_per_trigger', exit_goals: ['appointment_booked'], on_reply: 'pause', respect_quiet_hours: true, send_window_hours: 24 },
      steps: [wait(1), send(), waitFor('booking', 72, [], [send(), notify('Missed appointment, not rebooked after a reminder')])],
    }),
  },
  {
    key: 'click_follow_up', name: 'Campaign click follow-up',
    description: 'When someone clicks a campaign link but does not book within a day, send a follow-up and alert staff.',
    build: () => ({
      trigger: { event: 'whatsapp.campaign_clicked' },
      settings: { reentry: 'once_per_trigger', exit_goals: ['appointment_booked'], on_reply: 'pause', respect_quiet_hours: true, send_window_hours: 24 },
      steps: [waitFor('booking', 24, [], [send(), notify('Clicked a campaign link but did not book')])],
    }),
  },
];
