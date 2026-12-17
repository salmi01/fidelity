import { invitationRequest } from "@/server/management";

export function POST(request: Request) {
  return invitationRequest(request, false);
}
