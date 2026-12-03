import { useCallback, useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import { currentRoute, pathFor } from "./lib/routes";
import { validRequirements, REQUIREMENTS_MESSAGE } from "./lib/requirements";
import { hasUnresolvedOrders } from "./lib/serviceLifecycle";
import Wallet from "./pages/Wallet";
import Navbar from "./components/Navbar";
import Home from "./pages/Home";
import AccountAccess from "./pages/AccountAccess";
import Signup from "./pages/Signup";
import { readCampusOnboarding, signupEnabled } from "./lib/campusSignup";
import Payments from "./pages/Payments";
import Login from "./pages/Login";
import Marketplace from "./pages/Marketplace";
import ServiceDetail from "./pages/ServiceDetail";
import Community from "./pages/Community";
import QuestionDetail from "./pages/QuestionDetail";
import Leaderboard from "./pages/Leaderboard";
import Dashboard from "./pages/Dashboard";
import OrderDetail from "./pages/OrderDetail";
import AdminDisputes from "./pages/AdminDisputes";
import Profile from "./pages/Profile";
import Toast from "./components/Toast";
import { AppContext } from "./context/AppContext";
import "./index.css";

const EMPTY_APP_DATA = {
  users: [],
  services: [],
  orders: [],
  transactions: [],
  questions: [],
  orderMessages: [],
  orderDeliveries: [],
  orderCancellationRequests: [],
  orderRevisionRequests: [],
  orderDisputes: [],
  orderFiles: [],
  notifications: [],
};

const PROFILE_FIELDS =
  "id, full_name, username, email, college, college_id, role, bio, profile_image, points, is_verified, skills, rating, total_reviews, completed_orders, account_plan, created_at, updated_at";

const SERVICE_FIELDS =
  "id, seller_id, college_id, title, description, category, price_tokens, delivery_days, revisions_allowed, status, created_at, updated_at";

const ORDER_FIELDS =
  "id, service_id, college_id, buyer_id, seller_id, service_title, amount_tokens, status, escrow_status, delivery_days, revisions_allowed, revision_count, acceptance_deadline, accepted_at, delivered_at, completed_at, completion_method, cancelled_at, declined_at, expired_at, auto_release_at, requirements_text, requirements_ready, requirements_submitted_at, created_at, updated_at" +
  (import.meta.env.VITE_SERVICE_DELETION_ENABLED === 'true' ? ', service_snapshot' : '');

const MESSAGE_FIELDS =
  "id, order_id, sender_id, message, message_type, created_at";

const DELIVERY_FIELDS =
  "id, order_id, submitted_by, revision_number, delivery_note, external_link, created_at";

const CANCELLATION_REQUEST_FIELDS =
  "id, order_id, requested_by, reason, status, responded_by, created_at, responded_at, updated_at";

const REVISION_REQUEST_FIELDS =
  "id, order_id, requested_by, revision_number, reason, created_at";

const DISPUTE_FIELDS =
  "id, order_id, raised_by, reason, status, created_at, resolved_at, resolved_by, resolution_type, resolution_note, buyer_award_tokens, seller_award_tokens";

const ORDER_FILE_FIELDS =
  "id, order_id, uploaded_by, storage_path, original_name, mime_type, size_bytes, attachment_type, created_at";

const NOTIFICATION_FIELDS =
  "id, user_id, order_id, type, title, message, is_read, read_at, created_at";

const MAX_ORDER_FILE_SIZE = 20 * 1024 * 1024;
const MAX_ORDER_FILES_PER_UPLOAD = 3;
const ALLOWED_ORDER_FILE_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "pdf",
  "txt",
  "zip",
  "docx",
  "pptx",
  "mp4",
]);

const ORDER_FILE_MIME_BY_EXTENSION = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
  txt: "text/plain",
  zip: "application/zip",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  mp4: "video/mp4",
};

const capitalize = (value = "") =>
  value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();

const mergeUserIntoList = (users, user) => {
  const exists = users.some((item) => item.id === user.id);

  return exists
    ? users.map((item) => (item.id === user.id ? { ...item, ...user } : item))
    : [...users, user];
};

const mergeUsersIntoList = (users, incomingUsers) =>
  incomingUsers.reduce(
    (result, user) => mergeUserIntoList(result, user),
    users
  );

const mapProfileToAppUser = (profile, authUser = null, wallet = null) => {
  const fallbackEmail = authUser?.email || profile.email || "";
  const fallbackName = fallbackEmail.split("@")[0] || "User";

  return {
    id: profile.id,
    name: profile.full_name || fallbackName,
    full_name: profile.full_name || fallbackName,
    username: profile.username || fallbackName,
    email: profile.email || fallbackEmail,
    college: profile.college || "",
    collegeId: profile.college_id || null,
    college_id: profile.college_id || null,
    role: profile.role || "student",
    bio: profile.bio || "",
    avatar: profile.profile_image || null,
    profile_image: profile.profile_image || null,
    points: profile.points ?? 0,
    isVerified: profile.is_verified ?? false,
    is_verified: profile.is_verified ?? false,
    skills: profile.skills ?? [],
    rating: Number(profile.rating ?? 0),
    totalReviews: profile.total_reviews ?? 0,
    completedOrders: profile.completed_orders ?? 0,
    plan: capitalize(profile.account_plan || "basic"),
    account_plan: profile.account_plan || "basic",
    tokens: wallet?.available_tokens ?? 0,
    escrowBalance: wallet?.escrow_tokens ?? 0,
    earnings: 0,
    createdAt: profile.created_at,
    updatedAt: profile.updated_at,
  };
};

const mapServiceRow = (row) => ({
  id: row.id,
  sellerId: row.seller_id,
  collegeId: row.college_id,
  title: row.title,
  description: row.description,
  category: row.category,
  price: row.price_tokens,
  deliveryTime: row.delivery_days,
  revisionsAllowed: row.revisions_allowed,
  status: row.status,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapOrderRow = (row) => ({
  id: row.id,
  serviceId: row.service_id,
  collegeId: row.college_id,
  buyerId: row.buyer_id,
  sellerId: row.seller_id,
  serviceTitle: row.service_title,
  serviceSnapshot: row.service_snapshot,
  amount: row.amount_tokens,
  amountTokens: row.amount_tokens,
  status: row.status,
  escrowStatus: row.escrow_status,
  escrowHeld: row.escrow_status === "held",
  deliveryTime: row.delivery_days,
  maxRevisions: row.revisions_allowed,
  revisionCount: row.revision_count,
  acceptanceDeadline: row.acceptance_deadline,
  acceptedAt: row.accepted_at,
  deliveredAt: row.delivered_at,
  completedAt: row.completed_at,
  completionMethod: row.completion_method || null,
  cancelledAt: row.cancelled_at,
  declinedAt: row.declined_at,
  expiredAt: row.expired_at,
  autoReleaseAt: row.auto_release_at,
  requirementsText: row.requirements_text || "",
  requirementsReady: row.requirements_ready ?? false,
  requirementsSubmittedAt: row.requirements_submitted_at,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapMessageRow = (row) => ({
  id: row.id,
  orderId: row.order_id,
  senderId: row.sender_id,
  message: row.message,
  messageType: row.message_type,
  createdAt: row.created_at,
});

const mapDeliveryRow = (row) => ({
  id: row.id,
  orderId: row.order_id,
  submittedBy: row.submitted_by,
  revisionNumber: row.revision_number,
  deliveryNote: row.delivery_note,
  externalLink: row.external_link,
  createdAt: row.created_at,
});

const mapCancellationRequestRow = (row) => ({
  id: row.id,
  orderId: row.order_id,
  requestedBy: row.requested_by,
  reason: row.reason,
  status: row.status,
  respondedBy: row.responded_by,
  createdAt: row.created_at,
  respondedAt: row.responded_at,
  updatedAt: row.updated_at,
});

const mapRevisionRequestRow = (row) => ({
  id: row.id,
  orderId: row.order_id,
  requestedBy: row.requested_by,
  revisionNumber: row.revision_number,
  reason: row.reason,
  createdAt: row.created_at,
});

const mapDisputeRow = (row) => ({
  id: row.id,
  orderId: row.order_id,
  raisedBy: row.raised_by,
  reason: row.reason,
  status: row.status,
  createdAt: row.created_at,
  resolvedAt: row.resolved_at,
  resolvedBy: row.resolved_by,
  resolutionType: row.resolution_type,
  resolutionNote: row.resolution_note,
  buyerAwardTokens: row.buyer_award_tokens ?? 0,
  sellerAwardTokens: row.seller_award_tokens ?? 0,
});

const mapOrderFileRow = (row) => ({
  id: row.id,
  orderId: row.order_id,
  uploadedBy: row.uploaded_by,
  storagePath: row.storage_path,
  originalName: row.original_name,
  mimeType: row.mime_type,
  sizeBytes: Number(row.size_bytes || 0),
  attachmentType: row.attachment_type,
  createdAt: row.created_at,
});

const mapNotificationRow = (row) => ({
  id: row.id,
  userId: row.user_id,
  orderId: row.order_id,
  type: row.type,
  title: row.title,
  message: row.message,
  read: row.is_read ?? false,
  readAt: row.read_at,
  createdAt: row.created_at,
});

function getFileExtension(fileName = "") {
  const dotIndex = fileName.lastIndexOf(".");
  return dotIndex >= 0 ? fileName.slice(dotIndex + 1).toLowerCase() : "";
}

function validateOrderFiles(files) {
  const selectedFiles = Array.from(files || []);

  if (selectedFiles.length === 0) {
    return { ok: false, message: "Select at least one file." };
  }

  if (selectedFiles.length > MAX_ORDER_FILES_PER_UPLOAD) {
    return {
      ok: false,
      message: `You can upload a maximum of ${MAX_ORDER_FILES_PER_UPLOAD} files at once.`,
    };
  }

  for (const file of selectedFiles) {
    if (!file.size || file.size > MAX_ORDER_FILE_SIZE) {
      return {
        ok: false,
        message: `${file.name} must be smaller than 20 MB.`,
      };
    }

    if (!ALLOWED_ORDER_FILE_EXTENSIONS.has(getFileExtension(file.name))) {
      return {
        ok: false,
        message: `${file.name} has a file type that is not allowed.`,
      };
    }
  }

  return { ok: true, files: selectedFiles };
}

function getUploadMimeType(file) {
  return ORDER_FILE_MIME_BY_EXTENSION[getFileExtension(file.name)] || file.type;
}

function createStorageFileName(originalName) {
  const extension = getFileExtension(originalName);
  const rawBase = originalName.slice(0, -(extension.length + 1));
  const safeBase =
    rawBase
      .normalize("NFKD")
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "file";
  const randomId =
    globalThis.crypto?.randomUUID?.() ||
    `${Date.now()}-${Math.random().toString(16).slice(2)}`;

  return `${randomId}-${safeBase}.${extension}`;
}

async function fetchAuthenticatedUser(authUser) {
  const [profileResult, walletResult] = await Promise.all([
    supabase.from("users").select(PROFILE_FIELDS).eq("id", authUser.id).single(),
    supabase
      .from("wallets")
      .select("available_tokens, escrow_tokens")
      .eq("user_id", authUser.id)
      .single(),
  ]);

  if (profileResult.error) {
    throw new Error(`Could not load profile: ${profileResult.error.message}`);
  }

  if (walletResult.error) {
    throw new Error(`Could not load wallet: ${walletResult.error.message}`);
  }

  return mapProfileToAppUser(
    profileResult.data,
    authUser,
    walletResult.data
  );
}

async function fetchCollegeUsers(collegeId) {
  if (!collegeId) return [];

  const { data: profileRows, error } = await supabase
    .from("users")
    .select(PROFILE_FIELDS)
    .eq("college_id", collegeId)
    .order("full_name", { ascending: true });

  if (error) {
    // College-user loading is useful for profiles and the leaderboard,
    // but it should never block login or the marketplace.
    console.warn("Could not load college users:", error.message);
    return [];
  }

  return (profileRows || []).map((profile) => mapProfileToAppUser(profile));
}

async function fetchServicesAndSellers() {
  const { data: serviceRows, error: serviceError } = await supabase
    .from("services")
    .select(SERVICE_FIELDS)
    .order("created_at", { ascending: false });

  if (serviceError) {
    throw new Error(`Could not load services: ${serviceError.message}`);
  }

  const sellerIds = [
    ...new Set((serviceRows || []).map((service) => service.seller_id)),
  ];

  let sellers = [];

  if (sellerIds.length > 0) {
    const { data: sellerRows, error: sellerError } = await supabase
      .from("users")
      .select(PROFILE_FIELDS)
      .in("id", sellerIds);

    if (sellerError) {
      throw new Error(`Could not load service sellers: ${sellerError.message}`);
    }

    sellers = (sellerRows || []).map((profile) =>
      mapProfileToAppUser(profile)
    );
  }

  return {
    services: (serviceRows || []).map(mapServiceRow),
    sellers,
  };
}

async function fetchOrdersAndParticipants() {
  const { data: orderRows, error: orderError } = await supabase
    .from("orders")
    .select(ORDER_FIELDS)
    .order("created_at", { ascending: false });

  if (orderError) {
    throw new Error(`Could not load orders: ${orderError.message}`);
  }

  const participantIds = [
    ...new Set(
      (orderRows || []).flatMap((order) => [order.buyer_id, order.seller_id])
    ),
  ];

  let participants = [];

  if (participantIds.length > 0) {
    const { data: participantRows, error: participantError } = await supabase
      .from("users")
      .select(PROFILE_FIELDS)
      .in("id", participantIds);

    if (participantError) {
      throw new Error(
        `Could not load order participants: ${participantError.message}`
      );
    }

    participants = (participantRows || []).map((profile) =>
      mapProfileToAppUser(profile)
    );
  }

  return {
    orders: (orderRows || []).map(mapOrderRow),
    participants,
  };
}


async function fetchOrderWorkspace() {
  const [
    messageResult,
    deliveryResult,
    cancellationResult,
    revisionResult,
    disputeResult,
    fileResult,
  ] = await Promise.all([
    supabase
      .from("order_messages")
      .select(MESSAGE_FIELDS)
      .order("created_at", { ascending: true }),
    supabase
      .from("order_deliveries")
      .select(DELIVERY_FIELDS)
      .order("created_at", { ascending: true }),
    supabase
      .from("order_cancellation_requests")
      .select(CANCELLATION_REQUEST_FIELDS)
      .order("created_at", { ascending: false }),
    supabase
      .from("order_revision_requests")
      .select(REVISION_REQUEST_FIELDS)
      .order("created_at", { ascending: false }),
    supabase
      .from("order_disputes")
      .select(DISPUTE_FIELDS)
      .order("created_at", { ascending: false }),
    supabase
      .from("order_files")
      .select(ORDER_FILE_FIELDS)
      .order("created_at", { ascending: true }),
  ]);

  if (messageResult.error) {
    throw new Error(
      `Could not load order messages: ${messageResult.error.message}`
    );
  }

  if (deliveryResult.error) {
    throw new Error(
      `Could not load order deliveries: ${deliveryResult.error.message}`
    );
  }

  if (cancellationResult.error) {
    throw new Error(
      `Could not load cancellation requests: ${cancellationResult.error.message}`
    );
  }

  if (revisionResult.error) {
    throw new Error(
      `Could not load revision requests: ${revisionResult.error.message}`
    );
  }

  if (disputeResult.error) {
    throw new Error(
      `Could not load disputes: ${disputeResult.error.message}`
    );
  }

  if (fileResult.error) {
    throw new Error(
      `Could not load order files: ${fileResult.error.message}`
    );
  }

  return {
    messages: (messageResult.data || []).map(mapMessageRow),
    deliveries: (deliveryResult.data || []).map(mapDeliveryRow),
    cancellationRequests: (cancellationResult.data || []).map(
      mapCancellationRequestRow
    ),
    revisionRequests: (revisionResult.data || []).map(mapRevisionRequestRow),
    disputes: (disputeResult.data || []).map(mapDisputeRow),
    files: (fileResult.data || []).map(mapOrderFileRow),
  };
}

async function fetchNotifications() {
  const { data: rows, error } = await supabase
    .from("notifications")
    .select(NOTIFICATION_FIELDS)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    throw new Error(`Could not load notifications: ${error.message}`);
  }

  return (rows || []).map(mapNotificationRow);
}

function getRpcRow(data) {
  return Array.isArray(data) ? data[0] : data;
}

export default function App() {
  const [{ page, pageParam }, setRoute] = useState(currentRoute);

  useEffect(() => {
    const restore = () => setRoute(currentRoute());
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  const [currentUser, setCurrentUser] = useState(null);
  const [pendingOnboarding, setPendingOnboarding] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [data, setData] = useState(() => ({ ...EMPTY_APP_DATA }));
  const [toast, setToast] = useState(null);

  const navigate = (nextPage, param = null) => {
    const path = pathFor(nextPage, param);
    if (window.location.pathname !== path) window.history.pushState(null, "", path);
    setRoute(currentRoute());
    window.scrollTo(0, 0);
  };

  const showToast = (msg, type = "info") => {
    setToast({ msg, type });
    window.setTimeout(() => setToast(null), 3500);
  };

  const storeAuthenticatedUser = useCallback((appUser) => {
    setCurrentUser(appUser);
    setData((prev) => ({
      ...prev,
      users: mergeUserIntoList(prev.users, appUser),
    }));
  }, []);

  const storeServicesAndSellers = useCallback(
    (services, sellers, appUser = null) => {
      setData((prev) => {
        const usersToMerge = appUser ? [...sellers, appUser] : sellers;

        return {
          ...prev,
          services,
          users: mergeUsersIntoList(prev.users, usersToMerge),
        };
      });
    },
    []
  );

  const storeOrdersAndParticipants = useCallback((orders, participants) => {
    setData((prev) => ({
      ...prev,
      orders,
      users: mergeUsersIntoList(prev.users, participants),
    }));
  }, []);

  const hydrateAuthenticatedApp = useCallback(
    async (authUser) => {
      if (signupEnabled) {
        const enrollment = await readCampusOnboarding(supabase);
        if (!enrollment.can_access) {
          setCurrentUser(null);
          setData({ ...EMPTY_APP_DATA });
          setPendingOnboarding(enrollment);
          return null;
        }
      }
      setPendingOnboarding(null);
      const appUser = await fetchAuthenticatedUser(authUser);

      const [
        collegeUsers,
        serviceBundle,
        orderBundle,
        workspaceBundle,
        notifications,
      ] = await Promise.all([
        fetchCollegeUsers(appUser.collegeId),
        fetchServicesAndSellers(),
        fetchOrdersAndParticipants(),
        fetchOrderWorkspace(),
        fetchNotifications(),
      ]);

      setCurrentUser(appUser);
      setData({
        ...EMPTY_APP_DATA,
        services: serviceBundle.services,
        orders: orderBundle.orders,
        orderMessages: workspaceBundle.messages,
        orderDeliveries: workspaceBundle.deliveries,
        orderCancellationRequests: workspaceBundle.cancellationRequests,
        orderRevisionRequests: workspaceBundle.revisionRequests,
        orderDisputes: workspaceBundle.disputes,
        orderFiles: workspaceBundle.files,
        notifications,
        users: mergeUsersIntoList([], [
          ...collegeUsers,
          ...serviceBundle.sellers,
          ...orderBundle.participants,
          appUser,
        ]),
      });

      return appUser;
    },
    []
  );

  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      try {
        const {
          data: { session },
          error,
        } = await supabase.auth.getSession();

        if (error) throw error;

        if (session?.user && active) {
          await hydrateAuthenticatedApp(session.user);
        }
      } catch (error) {
        console.error("Session restoration failed:", error);

        if (active) {
          setCurrentUser(null);
        }
      } finally {
        if (active) {
          setAuthLoading(false);
        }
      }
    };

    restoreSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session?.user) {
        if (active) {
          setCurrentUser(null);
          setPendingOnboarding(null);
          setAuthLoading(false);
          setData({ ...EMPTY_APP_DATA });
        }
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [hydrateAuthenticatedApp]);

  const login = async (email, password) => {
    try {
      const { data: authData, error } =
        await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        return {
          ok: false,
          message: mapAuthError(error),
        };
      }

      const appUser = await hydrateAuthenticatedApp(authData.user);
      if (!appUser) {
        navigate("signup");
        return { ok: true };
      }

      showToast("Welcome back!", "success");
      if (["home", "login"].includes(currentRoute().page)) navigate("dashboard");

      return { ok: true };
    } catch (error) {
      console.error("Login data loading failed:", error);

      await supabase.auth.signOut();

      return {
        ok: false,
        message:
          "Your account exists, but its profile, wallet, services, or orders could not be loaded. Please contact the administrator.",
      };
    } finally {
      setAuthLoading(false);
    }
  };

  const logout = async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
      showToast("Could not log out. Please try again.", "error");
      return;
    }

    setCurrentUser(null);
    setPendingOnboarding(null);
    navigate("home");
    showToast("Logged out successfully.", "info");
  };

  const updateUser = (updatedUser) => {
    storeAuthenticatedUser(updatedUser);
  };

  const refreshCurrentUser = async () => {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      throw new Error(error?.message || "Authenticated user not found.");
    }

    const appUser = await fetchAuthenticatedUser(user);
    storeAuthenticatedUser(appUser);
    return appUser;
  };

  const refreshOrders = useCallback(async () => {
    const orderBundle = await fetchOrdersAndParticipants();
    const participants = currentUser
      ? [...orderBundle.participants, currentUser]
      : orderBundle.participants;

    storeOrdersAndParticipants(orderBundle.orders, participants);
    return orderBundle.orders;
  }, [currentUser, storeOrdersAndParticipants]);

  const refreshOrderWorkspace = useCallback(async () => {
    const workspaceBundle = await fetchOrderWorkspace();

    setData((prev) => ({
      ...prev,
      orderMessages: workspaceBundle.messages,
      orderDeliveries: workspaceBundle.deliveries,
      orderCancellationRequests: workspaceBundle.cancellationRequests,
      orderRevisionRequests: workspaceBundle.revisionRequests,
      orderDisputes: workspaceBundle.disputes,
      orderFiles: workspaceBundle.files,
    }));

    return workspaceBundle;
  }, []);

  const refreshNotifications = useCallback(async () => {
    const notifications = await fetchNotifications();

    setData((prev) => ({
      ...prev,
      notifications,
    }));

    return notifications;
  }, []);

  const refreshUpdates = async () => {
    const results = await Promise.allSettled([
      refreshNotifications(),
      refreshCurrentUser(),
      refreshOrders(),
    ]);

    const failed = results.find((result) => result.status === "rejected");

    if (failed) {
      throw failed.reason;
    }

    return { ok: true };
  };

  useEffect(() => {
    if (!currentUser?.id) return undefined;

    const intervalId = window.setInterval(() => {
      refreshNotifications().catch((error) => {
        console.error("Notification refresh failed:", error);
      });
    }, 30000);

    return () => window.clearInterval(intervalId);
  }, [currentUser?.id, refreshNotifications]);

  const saveProfile = async ({ fullName, username, skills }) => {
    if (!currentUser) {
      return {
        ok: false,
        message: "You must be logged in to update your profile.",
      };
    }

    const cleanName = fullName.trim();
    const cleanUsername = username.trim().toLowerCase();
    const cleanSkills = Array.isArray(skills)
      ? skills.map((skill) => skill.trim()).filter(Boolean)
      : [];

    try {
      const { data: profile, error } = await supabase
        .from("users")
        .update({
          full_name: cleanName,
          username: cleanUsername,
          skills: cleanSkills,
          updated_at: new Date().toISOString(),
        })
        .eq("id", currentUser.id)
        .select(PROFILE_FIELDS)
        .single();

      if (error) {
        if (error.code === "23505") {
          return { ok: false, message: "That username is already taken." };
        }

        throw error;
      }

      const updatedUser = {
        ...currentUser,
        ...mapProfileToAppUser(profile, null, {
          available_tokens: currentUser.tokens,
          escrow_tokens: currentUser.escrowBalance,
        }),
      };

      storeAuthenticatedUser(updatedUser);

      return { ok: true, user: updatedUser };
    } catch (error) {
      console.error("Profile update failed:", error);
      return {
        ok: false,
        message: error.message || "Profile could not be updated. Please try again.",
      };
    }
  };

  const refreshServices = async () => {
    try {
      const serviceBundle = await fetchServicesAndSellers();
      storeServicesAndSellers(
        serviceBundle.services,
        serviceBundle.sellers,
        currentUser
      );
      return { ok: true };
    } catch (error) {
      console.error("Service refresh failed:", error);
      return {
        ok: false,
        message: error.message || "Services could not be loaded.",
      };
    }
  };

  const createService = async ({
    title,
    description,
    category,
    price,
    deliveryTime,
    revisions,
  }) => {
    if (!currentUser) {
      return { ok: false, message: "You must be logged in." };
    }

    if (!currentUser.collegeId) {
      return {
        ok: false,
        message: "Your account is not connected to a college.",
      };
    }

    const revisionCount = Number(revisions);

    if (
      !Number.isInteger(revisionCount) ||
      revisionCount < 1 ||
      revisionCount > 5
    ) {
      return {
        ok: false,
        message: "Revisions must be a whole number between 1 and 5.",
      };
    }

    try {
      const { data: serviceRow, error } = await supabase
        .from("services")
        .insert({
          seller_id: currentUser.id,
          college_id: currentUser.collegeId,
          title: title.trim(),
          description: description.trim(),
          category,
          price_tokens: Number(price),
          delivery_days: Number(deliveryTime),
          revisions_allowed: revisionCount,
          status: "active",
        })
        .select(SERVICE_FIELDS)
        .single();

      if (error) throw error;

      const service = mapServiceRow(serviceRow);

      setData((prev) => ({
        ...prev,
        services: [service, ...prev.services],
        users: mergeUserIntoList(prev.users, currentUser),
      }));

      return { ok: true, service };
    } catch (error) {
      console.error("Service creation failed:", error);
      return {
        ok: false,
        message: mapServiceError(error),
      };
    }
  };

  const deleteService = async (serviceId) => {
    if (import.meta.env.VITE_SERVICE_DELETION_ENABLED !== 'true') {
      return { ok: false, message: 'Service deletion is not available yet. You can archive it instead.' };
    }
    const service = data.services.find(item => item.id === serviceId);
    if (!currentUser || service?.sellerId !== currentUser.id) return { ok: false, message: 'Only the seller can delete this service.' };
    if (hasUnresolvedOrders(data.orders, serviceId)) return { ok: false, message: 'Resolve all orders before deleting this service.' };
    const { error } = await supabase.rpc('delete_own_service', { p_service_id: serviceId });
    if (error) return { ok: false, message: 'The service could not be deleted. Refresh your orders and try again. An unresolved order may still need your attention.' };
    setData(previous => ({ ...previous, services: previous.services.filter(item => item.id !== serviceId) }));
    // Deletion has succeeded; a history-refresh failure must not invite a duplicate delete.
    await Promise.allSettled([refreshOrders()]);
    return { ok: true };
  };

  const updateServiceStatus = async (serviceId, status) => {
    if (!['active', 'archived'].includes(status)) return { ok: false, message: 'Choose Activate or Archive.' };
    if (!currentUser) {
      return { ok: false, message: "You must be logged in." };
    }

    try {
      const { data: serviceRow, error } = await supabase
        .from("services")
        .update({ status })
        .eq("id", serviceId)
        .eq("seller_id", currentUser.id)
        .select(SERVICE_FIELDS)
        .single();

      if (error) throw error;

      const updatedService = mapServiceRow(serviceRow);

      setData((prev) => ({
        ...prev,
        services: prev.services.map((service) =>
          service.id === serviceId ? updatedService : service
        ),
      }));

      return { ok: true, service: updatedService };
    } catch (error) {
      console.error("Service status update failed:", error);
      return {
        ok: false,
        message: error.message || "Service status could not be updated.",
      };
    }
  };

  const placeOrder = async (serviceId, requirementsText) => {
    if (!validRequirements(requirementsText)) {
      return { ok: false, message: REQUIREMENTS_MESSAGE };
    }
    if (!currentUser) {
      return { ok: false, message: "You must be logged in." };
    }

    try {
      const { data: rpcData, error } = await supabase.rpc("place_order", {
        p_service_id: serviceId,
        p_requirements_text: requirementsText,
      });

      if (error) throw error;

      const orderRow = getRpcRow(rpcData);
      const order = mapOrderRow(orderRow);

      setData(prev => ({
        ...prev,
        orders: [order, ...prev.orders.filter(item => item.id !== order.id)],
      }));
      await Promise.allSettled([refreshCurrentUser(), refreshOrders(), refreshOrderWorkspace()]);

      return { ok: true, order };
    } catch (error) {
      console.error("Order placement failed:", error);
      return { ok: false, message: mapOrderError(error) };
    }
  };

  const cancelPendingOrder = async (orderId) => {
    try {
      const { data: rpcData, error } = await supabase.rpc(
        "cancel_pending_order",
        { p_order_id: orderId }
      );

      if (error) throw error;

      const order = mapOrderRow(getRpcRow(rpcData));
      await Promise.all([
        refreshCurrentUser(),
        refreshOrders(),
        refreshOrderWorkspace(),
      ]);
      return { ok: true, order };
    } catch (error) {
      console.error("Order cancellation failed:", error);
      return { ok: false, message: mapOrderError(error) };
    }
  };

  const acceptOrder = async (orderId) => {
    try {
      const { data: rpcData, error } = await supabase.rpc("accept_order", {
        p_order_id: orderId,
      });

      if (error) throw error;

      const order = mapOrderRow(getRpcRow(rpcData));
      await Promise.all([refreshOrders(), refreshOrderWorkspace()]);
      return { ok: true, order };
    } catch (error) {
      console.error("Order acceptance failed:", error);
      return { ok: false, message: mapOrderError(error) };
    }
  };

  const declineOrder = async (orderId) => {
    try {
      const { data: rpcData, error } = await supabase.rpc("decline_order", {
        p_order_id: orderId,
      });

      if (error) throw error;

      const order = mapOrderRow(getRpcRow(rpcData));
      await Promise.all([
        refreshCurrentUser(),
        refreshOrders(),
        refreshOrderWorkspace(),
      ]);
      return { ok: true, order };
    } catch (error) {
      console.error("Order decline failed:", error);
      return { ok: false, message: mapOrderError(error) };
    }
  };

  const sendOrderMessage = async (orderId, message) => {
    try {
      const { data: rpcData, error } = await supabase.rpc(
        "send_order_message",
        {
          p_order_id: orderId,
          p_message: message,
        }
      );

      if (error) throw error;

      const messageRow = getRpcRow(rpcData);
      const appMessage = mapMessageRow(messageRow);

      setData((prev) => ({
        ...prev,
        orderMessages: [...(prev.orderMessages || []), appMessage],
      }));

      return { ok: true, message: appMessage };
    } catch (error) {
      console.error("Order message failed:", error);
      return { ok: false, message: mapOrderError(error) };
    }
  };

  const submitOrderDelivery = async (
    orderId,
    deliveryNote,
    externalLink = ""
  ) => {
    try {
      const { data: rpcData, error } = await supabase.rpc(
        "submit_order_delivery",
        {
          p_order_id: orderId,
          p_delivery_note: deliveryNote,
          p_external_link: externalLink || null,
        }
      );

      if (error) throw error;

      const order = mapOrderRow(getRpcRow(rpcData));
      setData(prev => ({ ...prev, orders: prev.orders.map(item => item.id === order.id ? order : item) }));
      await refreshOrderWorkspace().catch(error => console.warn("Delivery activity refresh failed", error));

      return { ok: true, order };
    } catch (error) {
      console.error("Delivery submission failed:", error);
      return { ok: false, message: mapOrderError(error) };
    }
  };


  const requestOrderCancellation = async (orderId, reason) => {
    try {
      const { data: rpcData, error } = await supabase.rpc(
        "request_order_cancellation",
        {
          p_order_id: orderId,
          p_reason: reason,
        }
      );

      if (error) throw error;

      const request = mapCancellationRequestRow(getRpcRow(rpcData));
      await refreshOrderWorkspace();

      return { ok: true, request };
    } catch (error) {
      console.error("Cancellation request failed:", error);
      return { ok: false, message: mapOrderError(error) };
    }
  };

  const respondToOrderCancellation = async (requestId, approve) => {
    try {
      const { data: rpcData, error } = await supabase.rpc(
        "respond_to_order_cancellation",
        {
          p_request_id: requestId,
          p_approve: approve,
        }
      );

      if (error) throw error;

      const order = mapOrderRow(getRpcRow(rpcData));
      await Promise.all([
        refreshCurrentUser(),
        refreshOrders(),
        refreshOrderWorkspace(),
      ]);

      return { ok: true, order };
    } catch (error) {
      console.error("Cancellation response failed:", error);
      return { ok: false, message: mapOrderError(error) };
    }
  };

  const acceptDeliveredOrder = async (orderId) => {
    try {
      const { data: rpcData, error } = await supabase.rpc(
        "accept_delivered_order",
        { p_order_id: orderId }
      );

      if (error) throw error;

      const order = mapOrderRow(getRpcRow(rpcData));
      await Promise.all([
        refreshCurrentUser(),
        refreshOrders(),
        refreshOrderWorkspace(),
      ]);

      return { ok: true, order };
    } catch (error) {
      console.error("Delivered order acceptance failed:", error);
      return { ok: false, message: mapOrderError(error) };
    }
  };

  const requestOrderRevision = async (orderId, reason) => {
    try {
      const { data: rpcData, error } = await supabase.rpc(
        "request_order_revision",
        {
          p_order_id: orderId,
          p_reason: reason,
        }
      );

      if (error) throw error;

      const order = mapOrderRow(getRpcRow(rpcData));
      await Promise.all([refreshOrders(), refreshOrderWorkspace()]);

      return { ok: true, order };
    } catch (error) {
      console.error("Revision request failed:", error);
      return { ok: false, message: mapOrderError(error) };
    }
  };

  const raiseOrderDispute = async (orderId, reason) => {
    try {
      const { data: rpcData, error } = await supabase.rpc(
        "raise_order_dispute",
        {
          p_order_id: orderId,
          p_reason: reason,
        }
      );

      if (error) throw error;

      const order = mapOrderRow(getRpcRow(rpcData));
      await Promise.all([refreshOrders(), refreshOrderWorkspace()]);

      return { ok: true, order };
    } catch (error) {
      console.error("Order dispute failed:", error);
      return { ok: false, message: mapOrderError(error) };
    }
  };

  const uploadOrderFiles = async (
    orderId,
    files,
    attachmentType = "chat"
  ) => {
    if (!currentUser) {
      return { ok: false, message: "You must be logged in to upload files." };
    }

    const validation = validateOrderFiles(files);

    if (!validation.ok) {
      return validation;
    }

    if (!["chat", "delivery", "dispute_evidence"].includes(attachmentType)) {
      return { ok: false, message: "Invalid attachment category." };
    }

    const registeredFiles = [];

    try {
      for (const file of validation.files) {
        const storagePath = `${orderId}/${currentUser.id}/${createStorageFileName(
          file.name
        )}`;

        const { error: uploadError } = await supabase.storage
          .from("order-files")
          .upload(storagePath, file, {
            cacheControl: "3600",
            contentType: getUploadMimeType(file),
            upsert: false,
          });

        if (uploadError) throw uploadError;

        const { data: rpcData, error: registerError } = await supabase.rpc(
          "register_order_file",
          {
            p_order_id: orderId,
            p_storage_path: storagePath,
            p_original_name: file.name,
            p_attachment_type: attachmentType,
          }
        );

        if (registerError) {
          const { error: cleanupError } = await supabase.storage
            .from("order-files")
            .remove([storagePath]);

          if (cleanupError) {
            console.error("Orphan attachment cleanup failed:", cleanupError);
          }

          throw registerError;
        }

        registeredFiles.push(mapOrderFileRow(getRpcRow(rpcData)));
      }

      await refreshOrderWorkspace().catch(error => console.warn("Attachment list refresh failed", error));

      return { ok: true, files: registeredFiles };
    } catch (error) {
      console.error("Order file upload failed:", error);

      if (registeredFiles.length > 0) {
        await refreshOrderWorkspace().catch(() => undefined);
      }

      return {
        ok: false,
        files: registeredFiles,
        message: mapOrderFileError(error),
      };
    }
  };

  const openOrderFile = async (file) => {
    const previewWindow = window.open("about:blank", "_blank");

    if (previewWindow) {
      previewWindow.opener = null;
      previewWindow.document.title = "Opening secure attachment...";
      previewWindow.document.body.textContent = "Opening secure attachment...";
    }

    try {
      const { data: signedData, error } = await supabase.storage
        .from("order-files")
        .createSignedUrl(file.storagePath, 90);

      if (error) throw error;

      if (previewWindow) {
        previewWindow.location.replace(signedData.signedUrl);
      } else {
        window.location.assign(signedData.signedUrl);
      }

      return { ok: true };
    } catch (error) {
      previewWindow?.close();
      console.error("Secure file opening failed:", error);
      return { ok: false, message: mapOrderFileError(error) };
    }
  };

  const resolveOrderDispute = async ({
    disputeId,
    resolution,
    resolutionNote,
    buyerTokens = null,
  }) => {
    if (currentUser?.role !== "college_admin") {
      return {
        ok: false,
        message: "Only a college administrator can resolve disputes.",
      };
    }

    try {
      const { data: rpcData, error } = await supabase.rpc(
        "resolve_order_dispute",
        {
          p_dispute_id: disputeId,
          p_resolution: resolution,
          p_resolution_note: resolutionNote,
          p_buyer_tokens:
            resolution === "split" ? Number(buyerTokens) : null,
        }
      );

      if (error) throw error;

      const dispute = mapDisputeRow(getRpcRow(rpcData));

      await Promise.all([refreshOrders(), refreshOrderWorkspace()]);

      return { ok: true, dispute };
    } catch (error) {
      console.error("Dispute resolution failed:", error);
      return { ok: false, message: mapOrderError(error) };
    }
  };

  const pushNotification = (userId, type, title, message, orderId = null) => {
    const notification = {
      id: `local-${Date.now()}`,
      userId,
      type,
      title,
      message,
      orderId,
      read: false,
      readAt: null,
      createdAt: new Date().toISOString(),
    };

    setData((prev) => ({
      ...prev,
      notifications: [notification, ...(prev.notifications || [])],
    }));
  };

  const markNotifRead = async (notifId) => {
    if (String(notifId).startsWith("local-")) {
      setData((prev) => ({
        ...prev,
        notifications: (prev.notifications || []).map((notification) =>
          notification.id === notifId
            ? {
                ...notification,
                read: true,
                readAt: new Date().toISOString(),
              }
            : notification
        ),
      }));

      return { ok: true };
    }

    try {
      const readAt = new Date().toISOString();
      const { error } = await supabase
        .from("notifications")
        .update({ is_read: true, read_at: readAt })
        .eq("id", notifId);

      if (error) throw error;

      setData((prev) => ({
        ...prev,
        notifications: (prev.notifications || []).map((notification) =>
          notification.id === notifId
            ? { ...notification, read: true, readAt }
            : notification
        ),
      }));

      return { ok: true };
    } catch (error) {
      console.error("Notification read update failed:", error);
      return {
        ok: false,
        message: error.message || "Notification could not be marked as read.",
      };
    }
  };

  const markAllNotifsRead = async () => {
    try {
      const readAt = new Date().toISOString();
      const { error } = await supabase
        .from("notifications")
        .update({ is_read: true, read_at: readAt })
        .eq("is_read", false);

      if (error) throw error;

      setData((prev) => ({
        ...prev,
        notifications: (prev.notifications || []).map((notification) => ({
          ...notification,
          read: true,
          readAt: notification.readAt || readAt,
        })),
      }));

      return { ok: true };
    } catch (error) {
      console.error("Mark-all notifications failed:", error);
      return {
        ok: false,
        message: error.message || "Notifications could not be marked as read.",
      };
    }
  };

  // Community activity lives in this session until shared posts are available.
  const earnedPoints = new Map();
  for (const question of data.questions) {
    for (const reply of question.replies) {
      earnedPoints.set(reply.authorId, (earnedPoints.get(reply.authorId) || 0) + 1 + reply.likedBy.length);
    }
  }
  const withPoints = (user) => ({ ...user, points: user.points + (earnedPoints.get(user.id) || 0) });
  const ctx = {
    currentUser,
    data: { ...data, users: data.users.map(withPoints) },
    setData,
    navigate,
    showToast,
    login,
    logout,
    updateUser,
    saveProfile,
    refreshServices,
    refreshOrders,
    refreshOrderWorkspace,
    refreshNotifications,
    refreshUpdates,
    createService,
    updateServiceStatus,
    deleteService,
    placeOrder,
    cancelPendingOrder,
    acceptOrder,
    declineOrder,
    sendOrderMessage,
    submitOrderDelivery,
    requestOrderCancellation,
    respondToOrderCancellation,
    acceptDeliveredOrder,
    requestOrderRevision,
    raiseOrderDispute,
    uploadOrderFiles,
    openOrderFile,
    resolveOrderDispute,
    pushNotification,
    markNotifRead,
    markAllNotifsRead,
  };

  const renderPage = () => {
    if (["activate", "reset", "forgot"].includes(page)) return <AccountAccess key={page} page={page} />;
    if (authLoading) {
      return (
        <div className="page-container" style={{ textAlign: "center" }}>
          <p style={{ fontWeight: 700 }}>Loading your account...</p>
        </div>
      );
    }

    if (pendingOnboarding) return <Signup key="pending-account" authClient={supabase} initialEnrollment={pendingOnboarding} />;
    if (page === "unavailable") return <main className="page-container"><h1>Page unavailable</h1><p>Check the address or return to <a href="/">Home</a>.</p></main>;
    if (page === "signup") return <Signup />;
    if (page === "payments") return <Payments />;

    if (!currentUser && page !== "home" && page !== "login") {
      return <Login />;
    }

    switch (page) {
      case "home":
        return <Home />;
      case "login":
        return currentUser ? <Dashboard /> : <Login />;
      case "marketplace":
        return <Marketplace />;
      case "service-detail":
        return <ServiceDetail key={pageParam} serviceId={pageParam} />;
      case "community":
        return <Community />;
      case "question-detail":
        return <QuestionDetail key={pageParam} questionId={pageParam} />;
      case "leaderboard":
        return <Leaderboard />;
      case "wallet":
        return <Wallet key={currentUser.id} />;
      case "dashboard":
        return <Dashboard />;
      case "order-detail":
        return <OrderDetail key={pageParam} orderId={pageParam} />;
      case "students":
        return <main className="page-container"><h1>Student registration</h1><p>Students will join using their verified college email. Invitations are no longer used.</p><a href="/signup">View student signup</a></main>;
      case "admin-disputes":
        return <AdminDisputes />;
      case "profile":
        return <Profile key={pageParam} userId={pageParam} />;
      default:
        return <Home />;
    }
  };

  return (
    <AppContext.Provider value={ctx}>
      <div
        style={{
          minHeight: "100vh",
          background: "var(--cream)",
          fontFamily: "'Space Grotesk', sans-serif",
        }}
      >
        {!pendingOnboarding && <Navbar page={page} />}
        {renderPage()}
        {toast && <Toast msg={toast.msg} type={toast.type} />}
      </div>
    </AppContext.Provider>
  );
}

function mapAuthError(error) {
  const msg = error.message?.toLowerCase() ?? "";

  if (
    msg.includes("invalid login credentials") ||
    msg.includes("invalid password")
  ) {
    return "Incorrect email or password. Please try again.";
  }

  if (msg.includes("email not confirmed")) {
    return signupEnabled ? "Verify your college email through Join your campus to finish setting up your account." : "Your account email is not confirmed. Contact platform support.";
  }

  if (msg.includes("user not found") || msg.includes("no user")) {
    return "No account found with this email. Contact your college administrator.";
  }

  if (msg.includes("too many requests") || msg.includes("rate limit")) {
    return "Too many login attempts. Please wait a few minutes and try again.";
  }

  if (msg.includes("network") || msg.includes("fetch")) {
    return "Network error. Check your internet connection and try again.";
  }

  return error.message ?? "An unexpected error occurred. Please try again.";
}

function mapServiceError(error) {
  const message = error.message?.toLowerCase() || "";

  if (message.includes("row-level security")) {
    return "Your account is not allowed to create this service.";
  }

  if (message.includes("check constraint")) {
    return "One or more service fields are outside the allowed limits.";
  }

  return error.message || "Service could not be created. Please try again.";
}

function mapOrderFileError(error) {
  const message = error?.message || "";
  const normalized = message.toLowerCase();

  if (normalized.includes("payload too large") || normalized.includes("maximum allowed size")) {
    return "Each attachment must be 20 MB or smaller.";
  }

  if (normalized.includes("file type") || normalized.includes("mime type")) {
    return "That file type is not allowed for order attachments.";
  }

  if (normalized.includes("cannot upload files") || normalized.includes("row-level security")) {
    return "You cannot upload files to this order in its current state.";
  }

  if (normalized.includes("storage object was not found")) {
    return "The file uploaded, but its secure registration failed. Please try again with a renamed file.";
  }

  if (normalized.includes("attachment limit")) {
    return "The attachment limit for this order has been reached.";
  }

  if (normalized.includes("bucket not found")) {
    return "The private order-files bucket could not be found.";
  }

  if (normalized.includes("object not found") || normalized.includes("not found")) {
    return "This attachment could not be found or you do not have access to it.";
  }

  return message || "The attachment action could not be completed.";
}

function mapOrderError(error) {
  const message = error.message || "";
  const normalized = message.toLowerCase();

  if (normalized.includes("insufficient token balance")) {
    return "You do not have enough tokens for this order.";
  }

  if (normalized.includes("ongoing order")) {
    return "You already have an ongoing order for this service.";
  }

  if (normalized.includes("currently unavailable")) {
    return "This service is paused or unavailable.";
  }

  if (normalized.includes("cannot order your own service")) {
    return "You cannot order your own service.";
  }

  if (normalized.includes("acceptance deadline")) {
    return "The seller acceptance deadline has passed.";
  }

  if (normalized.includes("no longer be cancelled")) {
    return "This order has already been accepted and cannot be cancelled directly.";
  }

  if (normalized.includes("requirements must contain")) {
    return REQUIREMENTS_MESSAGE;
  }

  if (normalized.includes("conversation is read-only")) {
    return "This order is closed, so the conversation is now read-only.";
  }

  if (normalized.includes("message must contain")) {
    return "Your message must contain between 1 and 4000 characters.";
  }

  if (normalized.includes("delivery note must contain")) {
    return "The delivery note must contain between 5 and 5000 characters.";
  }

  if (normalized.includes("external delivery link")) {
    return "The delivery link must begin with http:// or https://.";
  }

  if (normalized.includes("not currently ready for delivery")) {
    return "This order is not ready for delivery.";
  }

  if (normalized.includes("cancellation reason must contain")) {
    return "Enter a cancellation reason between 10 and 1000 characters.";
  }

  if (normalized.includes("cancellation request is already pending")) {
    return "A cancellation request is already waiting for a response.";
  }

  if (normalized.includes("cannot approve their own request")) {
    return "The other party must approve or reject this cancellation request.";
  }

  if (normalized.includes("already been processed")) {
    return "This cancellation request has already been processed.";
  }

  if (normalized.includes("only be requested while work is active")) {
    return "Cancellation can only be requested while the work is active.";
  }

  if (normalized.includes("no longer eligible for mutual cancellation")) {
    return "This order is no longer eligible for mutual cancellation.";
  }

  if (normalized.includes("not waiting for buyer approval")) {
    return "This order is not currently waiting for buyer approval.";
  }

  if (normalized.includes("only the buyer can accept")) {
    return "Only the buyer can accept the delivered work.";
  }

  if (normalized.includes("revision reason must contain")) {
    return "Enter a revision reason between 10 and 2000 characters.";
  }

  if (normalized.includes("revision limit has been reached")) {
    return "The revision limit for this order has been reached.";
  }

  if (normalized.includes("revision can only be requested")) {
    return "A revision can only be requested after an official delivery.";
  }

  if (normalized.includes("dispute explanation must contain")) {
    return "Enter a dispute explanation between 20 and 3000 characters.";
  }

  if (normalized.includes("dispute can only be raised")) {
    return "A dispute can only be raised after an official delivery.";
  }

  if (normalized.includes("duplicate key") && normalized.includes("order_disputes")) {
    return "A dispute has already been raised for this order.";
  }

  if (normalized.includes("escrow has already been processed")) {
    return "Payment for this order has already been settled. Refresh to see the latest status.";
  }

  if (normalized.includes("not authorised to resolve disputes")) {
    return "You are not authorised to resolve disputes for this college.";
  }

  if (normalized.includes("already been resolved")) {
    return "This dispute has already been resolved.";
  }

  if (normalized.includes("resolution note must contain")) {
    return "Enter a resolution note between 20 and 3000 characters.";
  }

  if (normalized.includes("split resolution")) {
    return "For a split, the buyer amount must be at least 1 token and less than the full order amount.";
  }

  if (normalized.includes("invalid dispute resolution")) {
    return "Choose a valid dispute resolution option.";
  }

  return message || "The order action could not be completed.";
}
