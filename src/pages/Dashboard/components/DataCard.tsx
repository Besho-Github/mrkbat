import React, { ReactNode } from 'react';

interface DataCardProps {
  title: string;
  children: ReactNode;
}

const DataCard: React.FC<DataCardProps> = ({ title, children }) => {
  return (
    <div className="card p-5 transition-all duration-300 hover:shadow-lg lg:p-6">
      <div className="mb-5 flex items-center justify-between border-b border-gray-100 pb-4 dark:border-[#1f1f1f]">
        <h3 className="section-title">{title}</h3>
      </div>
      {children}
    </div>
  );
};

export default DataCard;
