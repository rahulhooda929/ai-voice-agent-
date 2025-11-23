import React from 'react';
import { OrderItem, OrderState } from '../types';
import { Coffee, CheckCircle, CupSoda } from 'lucide-react';

interface Props {
  order: OrderState;
}

const OrderTicket: React.FC<Props> = ({ order }) => {
  if (order.items.length === 0) {
    return (
      <div className="bg-white rounded-2xl p-8 shadow-lg border border-coffee-100 flex flex-col items-center justify-center min-h-[400px] text-center">
        <div className="w-16 h-16 bg-coffee-50 rounded-full flex items-center justify-center mb-4">
          <Coffee className="w-8 h-8 text-coffee-400" />
        </div>
        <h3 className="text-xl font-serif font-bold text-coffee-900 mb-2">Your Ticket is Empty</h3>
        <p className="text-coffee-600">Start speaking to place an order with Aria, your AI Barista.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-coffee-100 overflow-hidden flex flex-col min-h-[400px]">
      {/* Header */}
      <div className="bg-coffee-900 p-4 flex items-center justify-between">
        <h3 className="text-white font-serif font-bold text-lg flex items-center gap-2">
          <Coffee className="w-5 h-5" />
          Current Order
        </h3>
        <span className="bg-coffee-800 text-coffee-100 text-xs px-2 py-1 rounded-full">
          {order.items.length} Item{order.items.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* List */}
      <div className="flex-1 p-4 overflow-y-auto space-y-4">
        {order.items.map((item, idx) => (
          <div key={idx} className="border-b border-coffee-100 pb-4 last:border-0 last:pb-0">
            <div className="flex justify-between items-start mb-1">
              <h4 className="font-bold text-coffee-900 text-lg">{item.product}</h4>
              <span className="text-sm font-medium text-coffee-500 bg-coffee-50 px-2 py-1 rounded">
                {item.size}
              </span>
            </div>
            
            <div className="text-sm text-coffee-600 grid grid-cols-2 gap-x-4 gap-y-1 mt-2">
              <div className="flex items-center gap-1">
                <span className="text-coffee-400">Milk:</span> {item.milk}
              </div>
              <div className="flex items-center gap-1">
                <span className="text-coffee-400">Sugar:</span> {item.sugar}
              </div>
              {item.extras && item.extras.length > 0 && (
                <div className="col-span-2 flex items-start gap-1 mt-1">
                   <span className="text-coffee-400 whitespace-nowrap">Extras:</span> 
                   <span className="italic">{item.extras.join(', ')}</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Footer / Total Status */}
      <div className={`p-6 border-t border-coffee-100 ${order.isFinalized ? 'bg-green-50' : 'bg-coffee-50'}`}>
        {order.isFinalized ? (
          <div className="flex flex-col items-center text-center text-green-800">
             <CheckCircle className="w-8 h-8 mb-2 text-green-600" />
             <p className="font-bold text-lg">Order Finalized!</p>
             <p className="text-sm opacity-80">Receipt has been generated.</p>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center text-coffee-600">
            <div className="flex items-center gap-2 mb-1 animate-pulse">
              <div className="w-2 h-2 bg-coffee-500 rounded-full"></div>
              <span className="text-sm font-medium">Taking order...</span>
            </div>
            <p className="text-xs text-coffee-400">Say "That's all" to finalize.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default OrderTicket;