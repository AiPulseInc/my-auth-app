"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface User {
  id: string;
  name: string;
  email: string;
  status: "pending" | "active" | "inactive" | "deleted";
  role: "user" | "admin";
  credits: number;
  approved_at?: number | null;
  approved_by?: string | null;
  created_at: number;
  updated_at: number;
}

type StatusFilter = "all" | "pending" | "active" | "inactive" | "deleted";

export default function AdminDashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [showCreditModal, setShowCreditModal] = useState(false);
  const [creditAmount, setCreditAmount] = useState<number>(0);
  const [creditDescription, setCreditDescription] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [pendingRoleChange, setPendingRoleChange] = useState<{
    userId: string;
    userName: string;
    newRole: "user" | "admin";
  } | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{
    userId: string;
    userName: string;
  } | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
  }, [status, router]);

  useEffect(() => {
    if (session) {
      fetchUsers();
    }
  }, [session, statusFilter, searchQuery]);

  async function fetchUsers() {
    try {
      setLoading(true);
      setError(null);

      const WORKER_API_URL =
        process.env.NEXT_PUBLIC_WORKER_API_URL || "http://localhost:8787";

      // Get the token from the session
      // @ts-ignore - NextAuth session may have custom properties
      const token = session?.token || session?.accessToken;

      const params = new URLSearchParams();
      if (statusFilter !== "all") {
        params.append("status", statusFilter);
      }
      if (searchQuery) {
        params.append("search", searchQuery);
      }

      const response = await fetch(
        `${WORKER_API_URL}/api/admin/users?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to fetch users");
      }

      const data = await response.json();
      setUsers(data.users || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
      console.error("Error fetching users:", err);
    } finally {
      setLoading(false);
    }
  }

  async function handleUserAction(
    userId: string,
    action: "approve" | "activate" | "deactivate" | "delete"
  ) {
    setActionLoading(`${userId}-${action}`);
    try {
      const WORKER_API_URL =
        process.env.NEXT_PUBLIC_WORKER_API_URL || "http://localhost:8787";

      // @ts-ignore
      const token = session?.token || session?.accessToken;

      const endpoint =
        action === "delete"
          ? `/api/admin/users/${userId}`
          : `/api/admin/users/${userId}/${action}`;

      const response = await fetch(`${WORKER_API_URL}${endpoint}`, {
        method: action === "delete" ? "DELETE" : "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `Failed to ${action} user`);
      }

      toast.success(`User ${action}d successfully`);
      // Refresh the user list
      await fetchUsers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setActionLoading(null);
    }
  }

  function openRoleModal(userId: string, userName: string, newRole: "user" | "admin") {
    // @ts-ignore
    const currentUserId = session?.user?.id;

    if (userId === currentUserId && newRole === "user") {
      toast.error("You cannot demote yourself from admin");
      return;
    }

    setPendingRoleChange({ userId, userName, newRole });
    setShowRoleModal(true);
  }

  async function confirmRoleChange() {
    if (!pendingRoleChange) return;

    const { userId, newRole } = pendingRoleChange;

    setActionLoading(`${userId}-role`);
    setShowRoleModal(false);

    try {
      const WORKER_API_URL =
        process.env.NEXT_PUBLIC_WORKER_API_URL || "http://localhost:8787";

      // @ts-ignore
      const token = session?.token || session?.accessToken;

      const response = await fetch(
        `${WORKER_API_URL}/api/admin/users/${userId}/role`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ role: newRole }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to update role");
      }

      toast.success(`User role updated to ${newRole} successfully`);
      await fetchUsers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setActionLoading(null);
      setPendingRoleChange(null);
    }
  }

  function cancelRoleChange() {
    setShowRoleModal(false);
    setPendingRoleChange(null);
  }

  function openDeleteModal(userId: string, userName: string) {
    setPendingDelete({ userId, userName });
    setShowDeleteModal(true);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;

    setShowDeleteModal(false);
    await handleUserAction(pendingDelete.userId, "delete");
    setPendingDelete(null);
  }

  function cancelDelete() {
    setShowDeleteModal(false);
    setPendingDelete(null);
  }

  async function handleUpdateCredits() {
    if (!selectedUser || creditAmount === 0) {
      toast.error("Please enter a non-zero amount");
      return;
    }

    setActionLoading("credits");
    try {
      const WORKER_API_URL =
        process.env.NEXT_PUBLIC_WORKER_API_URL || "http://localhost:8787";

      // @ts-ignore
      const token = session?.token || session?.accessToken;

      const response = await fetch(
        `${WORKER_API_URL}/api/admin/users/${selectedUser.id}/credits`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            amount: creditAmount,
            description: creditDescription || undefined,
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to update credits");
      }

      const data = await response.json();
      toast.success(`Credits updated! New balance: ${data.newBalance}`);

      // Close modal and refresh
      setShowCreditModal(false);
      setSelectedUser(null);
      setCreditAmount(0);
      setCreditDescription("");
      await fetchUsers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setActionLoading(null);
    }
  }

  function openCreditModal(user: User) {
    setSelectedUser(user);
    setShowCreditModal(true);
    setCreditAmount(0);
    setCreditDescription("");
  }

  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-xl">Loading...</div>
      </div>
    );
  }

  if (!session) {
    return null;
  }

  // Check if user is admin (this should be in the session)
  // @ts-ignore
  const isAdmin = session?.user?.role === "admin";

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Access Denied</h1>
          <p className="text-gray-600">
            You do not have permission to access the admin dashboard.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-6">
      <h1 className="text-4xl font-bold mb-6">Admin Dashboard</h1>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      {/* Filters */}
      <div className="bg-white shadow rounded-lg p-6 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Filter by Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="w-full border border-gray-300 rounded-md px-3 py-2"
            >
              <option value="all">All Users</option>
              <option value="pending">Pending Approval</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="deleted">Deleted</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Search by Name or Email
            </label>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Enter name or email..."
              className="w-full border border-gray-300 rounded-md px-3 py-2"
            />
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white shadow rounded-lg overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                User
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Role
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Credits
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Created
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {users.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-4 text-center text-gray-500">
                  No users found
                </td>
              </tr>
            ) : (
              users.map((user) => (
                <tr key={user.id}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">
                      {user.name}
                    </div>
                    <div className="text-sm text-gray-500">{user.email}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span
                      className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                        user.status === "active"
                          ? "bg-green-100 text-green-800"
                          : user.status === "pending"
                          ? "bg-yellow-100 text-yellow-800"
                          : user.status === "inactive"
                          ? "bg-gray-100 text-gray-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {user.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center space-x-2">
                      <span
                        className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                          user.role === "admin"
                            ? "bg-purple-100 text-purple-800"
                            : "bg-blue-100 text-blue-800"
                        }`}
                      >
                        {user.role}
                      </span>
                      {/* @ts-ignore */}
                      {user.id !== session?.user?.id && (
                        <button
                          onClick={() =>
                            openRoleModal(
                              user.id,
                              user.name,
                              user.role === "admin" ? "user" : "admin"
                            )
                          }
                          disabled={actionLoading === `${user.id}-role`}
                          className="text-xs text-indigo-600 hover:text-indigo-900 disabled:text-gray-400"
                          title={`Change to ${user.role === "admin" ? "user" : "admin"}`}
                        >
                          {actionLoading === `${user.id}-role` ? "..." : "Change"}
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {user.credits}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {new Date(user.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                    {user.status === "pending" && (
                      <button
                        onClick={() => handleUserAction(user.id, "approve")}
                        className="text-green-600 hover:text-green-900"
                      >
                        Approve
                      </button>
                    )}
                    {user.status === "active" && (
                      <button
                        onClick={() => handleUserAction(user.id, "deactivate")}
                        className="text-yellow-600 hover:text-yellow-900"
                      >
                        Deactivate
                      </button>
                    )}
                    {user.status === "inactive" && (
                      <button
                        onClick={() => handleUserAction(user.id, "activate")}
                        className="text-green-600 hover:text-green-900"
                      >
                        Activate
                      </button>
                    )}
                    <button
                      onClick={() => openCreditModal(user)}
                      className="text-blue-600 hover:text-blue-900"
                    >
                      Credits
                    </button>
                    {user.status !== "deleted" && (
                      <button
                        onClick={() => openDeleteModal(user.id, user.name)}
                        className="text-red-600 hover:text-red-900"
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Credit Modal */}
      {showCreditModal && selectedUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <h2 className="text-2xl font-bold mb-4">
              Manage Credits for {selectedUser.name}
            </h2>
            <p className="text-gray-600 mb-4">
              Current balance: <strong>{selectedUser.credits} credits</strong>
            </p>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Amount (use negative numbers to subtract)
              </label>
              <input
                type="number"
                value={creditAmount}
                onChange={(e) => setCreditAmount(parseInt(e.target.value) || 0)}
                placeholder="Enter amount..."
                className="w-full border border-gray-300 rounded-md px-3 py-2"
              />
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Description (optional)
              </label>
              <input
                type="text"
                value={creditDescription}
                onChange={(e) => setCreditDescription(e.target.value)}
                placeholder="Enter description..."
                className="w-full border border-gray-300 rounded-md px-3 py-2"
              />
            </div>
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => {
                  setShowCreditModal(false);
                  setSelectedUser(null);
                  setCreditAmount(0);
                  setCreditDescription("");
                }}
                className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleUpdateCredits}
                disabled={creditAmount === 0}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                Update Credits
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Role Change Confirmation Modal */}
      {showRoleModal && pendingRoleChange && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <h2 className="text-2xl font-bold mb-4">Confirm Role Change</h2>
            <p className="text-gray-600 mb-6">
              Are you sure you want to change <strong>{pendingRoleChange.userName}</strong>'s role to{" "}
              <span
                className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                  pendingRoleChange.newRole === "admin"
                    ? "bg-purple-100 text-purple-800"
                    : "bg-blue-100 text-blue-800"
                }`}
              >
                {pendingRoleChange.newRole}
              </span>
              ?
            </p>
            {pendingRoleChange.newRole === "admin" && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3 mb-4">
                <p className="text-sm text-yellow-800">
                  <strong>Warning:</strong> This user will gain full administrative privileges,
                  including the ability to manage other users and access all admin features.
                </p>
              </div>
            )}
            <div className="flex justify-end space-x-2">
              <button
                onClick={cancelRoleChange}
                className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={confirmRoleChange}
                className={`px-4 py-2 rounded-md text-white ${
                  pendingRoleChange.newRole === "admin"
                    ? "bg-purple-600 hover:bg-purple-700"
                    : "bg-blue-600 hover:bg-blue-700"
                }`}
              >
                Confirm Change
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && pendingDelete && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <h2 className="text-2xl font-bold mb-4">Confirm Delete</h2>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete <strong>{pendingDelete.userName}</strong>?
            </p>
            <div className="bg-red-50 border border-red-200 rounded-md p-3 mb-4">
              <p className="text-sm text-red-800">
                <strong>Warning:</strong> This action will mark the user as deleted. This operation cannot be easily undone.
              </p>
            </div>
            <div className="flex justify-end space-x-2">
              <button
                onClick={cancelDelete}
                className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
              >
                Delete User
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
