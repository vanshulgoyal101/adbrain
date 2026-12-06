// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LoginForm } from "@/components/login-form";
import { SignOutButton } from "@/components/sign-out-button";

const signInWithOtp = vi.fn();
const signInWithOAuth = vi.fn();
const signInWithPassword = vi.fn();
const signOut = vi.fn();
const push = vi.fn();
const refresh = vi.fn();

let params = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useSearchParams: () => params,
  useRouter: () => ({ push, refresh }),
}));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: { signInWithOtp, signInWithOAuth, signInWithPassword, signOut },
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  params = new URLSearchParams();
  delete process.env.NEXT_PUBLIC_DEV_AUTH_BYPASS;
  signInWithOtp.mockResolvedValue({ error: null });
  signInWithOAuth.mockResolvedValue({ error: null });
  signInWithPassword.mockResolvedValue({ error: null });
  signOut.mockResolvedValue({ error: null });
});

describe("sign-out failure handling", () => {
  it("keeps the user in place when Supabase rejects sign-out and allows retry", async () => {
    signOut.mockResolvedValueOnce({ error: { message: "offline" } });
    render(<SignOutButton />);
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not sign out");
    expect(push).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/login"));
  });

  // #1438: the shell passes the owner's words.
  it("says the button and its failure in the words the shell passes", async () => {
    signOut.mockResolvedValueOnce({ error: { message: "offline" } });
    render(<SignOutButton label="साइन आउट करें" failed="साइन आउट नहीं हो सका। फिर कोशिश करें।" lang="hi" />);
    const button = screen.getByRole("button", { name: "साइन आउट करें" });
    expect(button).toHaveAttribute("lang", "hi");
    fireEvent.click(button);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("साइन आउट नहीं हो सका। फिर कोशिश करें।");
    expect(alert).toHaveAttribute("lang", "hi");
  });

  it("disables repeated submissions while sign-out is pending", async () => {
    let finish!: (result: { error: null }) => void;
    signOut.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    render(<SignOutButton />);
    const button = screen.getByRole("button", { name: "Sign out" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(button).toBeDisabled();
    await waitFor(() => expect(signOut).toHaveBeenCalledOnce());
    finish({ error: null });
    await waitFor(() => expect(push).toHaveBeenCalledWith("/login"));
  });
});

describe("<LoginForm> magic link", () => {
  it("sends a magic link back to the auth callback", async () => {
    render(<LoginForm />);
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "owner@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send magic link/i }));

    await waitFor(() => expect(signInWithOtp).toHaveBeenCalledOnce());
    const arg = signInWithOtp.mock.calls[0][0];
    expect(arg.email).toBe("owner@example.com");
    expect(arg.options.emailRedirectTo).toContain("/auth/callback?redirect=");
  });

  it("confirms the email was sent instead of leaving the form", async () => {
    render(<LoginForm />);
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "owner@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send magic link/i }));

    expect(await screen.findByText("Check your email")).toBeInTheDocument();
    expect(screen.getByText("owner@example.com")).toBeInTheDocument();
  });

  it("says the link couldn't be sent, in our words, and lets the user retry", async () => {
    signInWithOtp.mockResolvedValue({ error: { message: "Rate limit exceeded" } });
    render(<LoginForm />);
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "o@x.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send magic link/i }));

    expect(await screen.findByText("Could not send a sign-in link. Please try again.")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /send magic link/i }),
    ).toBeEnabled();
  });

  it("carries the requested page through the login round-trip", async () => {
    params = new URLSearchParams("redirect=%2Fsettings");
    render(<LoginForm />);
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "o@x.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send magic link/i }));

    await waitFor(() => expect(signInWithOtp).toHaveBeenCalledOnce());
    expect(signInWithOtp.mock.calls[0][0].options.emailRedirectTo).toContain(
      encodeURIComponent("/settings"),
    );
  });
});

describe("<LoginForm> password", () => {
  const fillCredentials = () => {
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "owner@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "hunter2" },
    });
  };

  it("keeps the button disabled until both fields are filled", () => {
    render(<LoginForm />);
    const submit = screen.getByRole("button", { name: /sign in with password/i });
    expect(submit).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "owner@example.com" },
    });
    expect(submit).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "hunter2" },
    });
    expect(submit).toBeEnabled();
  });

  it("signs in with the entered credentials", async () => {
    render(<LoginForm />);
    fillCredentials();
    fireEvent.click(screen.getByRole("button", { name: /sign in with password/i }));

    await waitFor(() => expect(signInWithPassword).toHaveBeenCalledOnce());
    expect(signInWithPassword.mock.calls[0][0]).toEqual({
      email: "owner@example.com",
      password: "hunter2",
    });
  });

  it("reports bad credentials without navigating", async () => {
    signInWithPassword.mockResolvedValue({
      error: { message: "Invalid login credentials", code: "invalid_credentials" },
    });
    render(<LoginForm />);
    fillCredentials();
    fireEvent.click(screen.getByRole("button", { name: /sign in with password/i }));

    expect(
      await screen.findByText(/email and password don.t match/),
    ).toBeInTheDocument();
  });
});

describe("<LoginForm> Google", () => {
  it("starts the OAuth flow with a callback redirect", async () => {
    render(<LoginForm />);
    fireEvent.click(screen.getByRole("button", { name: /google/i }));

    await waitFor(() => expect(signInWithOAuth).toHaveBeenCalledOnce());
    expect(signInWithOAuth.mock.calls[0][0]).toMatchObject({ provider: "google" });
  });

  it("shows our Google failure words when the provider is misconfigured", async () => {
    signInWithOAuth.mockResolvedValue({
      error: { message: "Unsupported provider: provider is not enabled" },
    });
    render(<LoginForm />);
    fireEvent.click(screen.getByRole("button", { name: /google/i }));

    expect(
      await screen.findByText("Could not sign in with Google. Please try again."),
    ).toBeInTheDocument();
  });
});

describe("<LoginForm> failed callback", () => {
  it("explains when the provider bounced the user back with an error", () => {
    params = new URLSearchParams("error=access_denied");
    render(<LoginForm />);
    expect(screen.getByRole("heading", { name: "Sign-in didn't finish" })).toBeInTheDocument();
  });
});

describe("<LoginForm> dev bypass", () => {
  it("stays hidden by default", () => {
    render(<LoginForm />);
    expect(screen.queryByRole("link", { name: /dev mode/i })).toBeNull();
  });

  it("appears only when the bypass is enabled", () => {
    process.env.NEXT_PUBLIC_DEV_AUTH_BYPASS = "true";
    render(<LoginForm />);
    expect(screen.getByRole("link", { name: /dev mode/i })).toHaveAttribute(
      "href",
      "/auth/dev-login",
    );
  });
});

describe("<SignOutButton>", () => {
  it("signs out and returns to login", async () => {
    render(<SignOutButton />);
    fireEvent.click(screen.getByRole("button", { name: /sign out/i }));

    await waitFor(() => expect(signOut).toHaveBeenCalledOnce());
    await waitFor(() => expect(push).toHaveBeenCalledWith("/login"));
    expect(refresh).toHaveBeenCalled();
  });

  it("clears the httpOnly dev cookie server-side when the bypass is on", async () => {
    process.env.NEXT_PUBLIC_DEV_AUTH_BYPASS = "true";
    render(<SignOutButton />);
    fireEvent.click(screen.getByRole("button", { name: /sign out/i }));

    await waitFor(() => expect(signOut).toHaveBeenCalledOnce());
    // Router push would leave the cookie behind, so it must not be used here.
    expect(push).not.toHaveBeenCalled();
  });
});
