export const EXCHANGE_SIMULATION_STAGES = Object.freeze([
  { id: 'initiate', title: 'Initiating exchange', detail: 'Exchange Alpha opens an information request.' },
  { id: 'validate', title: 'Validating information', detail: 'Required fields and formats are checked.' },
  { id: 'standardize', title: 'Standardizing data', detail: 'A supported IVMS 101-compatible subset is prepared.' },
  { id: 'encrypt', title: 'Encrypting information', detail: 'The demonstration payload is protected for delivery.' },
  { id: 'transmit', title: 'Transmitting information', detail: 'The request moves through the Northstar gateway.' },
  { id: 'acknowledge', title: 'Receiving acknowledgment', detail: 'Exchange Beta confirms receipt of the information.' },
])

export const IDLE_SIMULATION = Object.freeze({ status: 'idle', activeStage: -1 })

export function startExchangeSimulation() {
  return { status: 'running', activeStage: 0 }
}

export function advanceExchangeSimulation(state) {
  if (state.status !== 'running') return state
  if (state.activeStage >= EXCHANGE_SIMULATION_STAGES.length - 1) {
    return { status: 'complete', activeStage: state.activeStage }
  }
  return { status: 'running', activeStage: state.activeStage + 1 }
}
