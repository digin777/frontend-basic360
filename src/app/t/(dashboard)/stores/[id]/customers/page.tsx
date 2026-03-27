import React from 'react';

const CustomersPage = ({ params }: { params: { id: string } }) => {
  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">
        Customers
      </h1>
      <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
        Manage customer records and interactions.
      </p>
    </div>
  );
};

export default CustomersPage;
