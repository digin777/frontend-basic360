import React from 'react';

const StoreSettingsPage = ({ params }: { params: { id: string } }) => {
  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">
        Store Settings
      </h1>
      <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
        Configure store preferences and general settings.
      </p>
    </div>
  );
};

export default StoreSettingsPage;
