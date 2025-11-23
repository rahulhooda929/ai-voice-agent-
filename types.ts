export interface OrderItem {
  id: string;
  product: string;
  size: string;
  milk: string;
  sugar: string;
  extras: string[];
  status: 'pending' | 'confirmed';
}

export interface OrderState {
  items: OrderItem[];
  isFinalized: boolean;
}

export enum AudioStatus {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTING = 'CONNECTING',
  CONNECTED = 'CONNECTED',
  LISTENING = 'LISTENING',
  SPEAKING = 'SPEAKING',
  ERROR = 'ERROR'
}

// Helper type for the visualizer
export interface FrequencyData {
  values: Uint8Array;
}