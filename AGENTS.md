# Architecture rules
- Keep platform-wide typography, material, and motion rules in the shared theme and Tailwind tokens so all existing pages inherit one consistent design without changing their behavior.
- Keep the homepage hero independent from shared navigation and platform styling so a visual change to one cannot roll back the others.
- Scope the original slideshow palette to its own stylesheet so restoring the hero cannot alter shared platform tokens.
- Resolve follower identities through the safe public profile view, not the self-only users view, so discovery respects existing profile visibility without exposing private columns.