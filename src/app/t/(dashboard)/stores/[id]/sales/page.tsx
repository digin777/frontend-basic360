import React from 'react';

const SalesPage = ({ params }: { params: { id: string } }) => {
  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">
        Sales
      </h1>
      <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
        Manage sales transactions and orders.
      </p>
    </div>
  );
};

export default SalesPage;
