import React from 'react';

const ReportsPage = ({ params }: { params: { id: string } }) => {
  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">
        Reports
      </h1>
      <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
        View store analytics and performance reports.
      </p>
    </div>
  );
};

export default ReportsPage;
