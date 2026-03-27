import React from 'react';

const PurchasesPage = ({ params }: { params: { id: string } }) => {
  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">
        Purchases
      </h1>
      <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
        Manage purchase orders and supplier transactions.
      </p>
    </div>
  );
};

export default PurchasesPage;
