'use client';

import { Toaster } from 'react-hot-toast';
import { ToastContainer } from 'react-toastify';

// App-wide toast hosts.
// - react-toastify: auth screens (login, sign up, forgot password) — success and error messages.
// - react-hot-toast: still used by the Activity and MX Files pages.
export default function AppToaster() {
  return (
    <>
      <ToastContainer
        position="top-right"
        autoClose={5000}
        newestOnTop
        closeOnClick={false}
        pauseOnHover
        pauseOnFocusLoss
        draggable
        theme="light"
        toastClassName="app-toast"
      />
      <Toaster
        position="top-center"
        gutter={10}
        toastOptions={{
          duration: 5000,
          style: { fontSize: '14px', borderRadius: '6px' },
        }}
      />
    </>
  );
}
