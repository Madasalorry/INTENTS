import { createFileRoute } from "@tanstack/react-router";
import { PlaygroundPage } from "@/components/playground/page";

// Mock data only: no sign-in, no database, no server functions.
export const Route = createFileRoute("/playground")({ component: PlaygroundPage });
