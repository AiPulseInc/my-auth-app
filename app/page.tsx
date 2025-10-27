// app/page.tsx
export default function Home() {
  return (
    <div className="px-4 py-6">
      <h1 className="text-4xl font-bold mb-4">Welcome to Our App</h1>
      <p className="text-lg text-gray-600">
        This is a public page that everyone can see.
      </p>
      <div className="mt-6">
        <h2 className="text-2xl font-semibold mb-3">Features:</h2>
        <ul className="list-disc pl-5 space-y-2">
          <li>Public content for all visitors</li>
          <li>Protected dashboard for authenticated users</li>
          <li>User profiles and settings</li>
        </ul>
      </div>
    </div>
  );
}
