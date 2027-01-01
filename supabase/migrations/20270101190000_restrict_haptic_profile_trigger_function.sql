-- The profile bootstrap function is trigger-only, not a public RPC endpoint.
-- Keep trigger execution working while preventing anon/authenticated RPC calls.
revoke execute on function public.handle_new_haptic_user() from public, anon, authenticated;
