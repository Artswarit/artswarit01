import { assert, assertFalse } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { timingSafeEqual } from "./timingSafe.ts";
Deno.test("equal digests match", () => assert(timingSafeEqual("abc123", "abc123")));
Deno.test("different digests do not match", () => assertFalse(timingSafeEqual("abc123", "abc124")));
Deno.test("different lengths do not match", () => assertFalse(timingSafeEqual("abc", "abcd")));
Deno.test("empty signature does not match", () => assertFalse(timingSafeEqual("abc", "")));
