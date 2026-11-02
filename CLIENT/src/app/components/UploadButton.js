'use client';

import { Upload } from 'lucide-react';
import { useState } from 'react';

export default function UploadButton({ onFilesAdded }) {
  const [isDragging, setIsDragging] = useState(false);

  const handleFileInput = (e) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      onFilesAdded(files);
    }
  };

  return (
    <div>
      <label
        htmlFor="file-upload"
        className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-sm font-medium cursor-pointer transition-colors"
      >
        <Upload className="h-4 w-4" />
        <span>Upload Files</span>
        <input
          id="file-upload"
          name="file-upload"
          type="file"
          className="sr-only"
          multiple
          accept=".mx,.MX"
          onChange={handleFileInput}
        />
      </label>
    </div>
  );
}
