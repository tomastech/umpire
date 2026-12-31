import Std

/- Safety properties of local verification. These models assume the validated schema,
   UTF-8 byte counts from Buffer.byteLength, atomic file publication and stable storage.
   URL parsing and browser observations are inputs. TypeScript tests exercise the bridge. -/
namespace Acceptance

-- A1 and A2. Model the pre-publication byte guard and bounded reader on complete files.
abbrev File := List UInt8

def publish (limit : Nat) (prior next : File) : File :=
  if next.length ≤ limit then next else prior

def readBounded (limit : Nat) (file : File) : Option File :=
  if file.length ≤ limit then some file else none

theorem read_after_publish {limit : Nat} {prior : File} (next : File)
    (readable : prior.length ≤ limit) :
    readBounded limit (publish limit prior next) =
      some (if next.length ≤ limit then next else prior) := by
  by_cases fits : next.length ≤ limit <;> simp [publish, readBounded, fits, readable]

theorem readable_history {limit : Nat} {initial : File} (writes : List File)
    (start : initial.length ≤ limit) :
    (writes.foldl (publish limit) initial).length ≤ limit := by
  induction writes generalizing initial with
  | nil => exact start
  | cons next rest ih =>
    apply ih
    unfold publish
    split <;> assumption

-- Conservative envelopes for compact JSON. A UTF-16 unit needs at most six bytes.
-- Receipt trial fields include two observable values, head, scenario, environment,
-- artifact and CI (reports, test IDs, visual metadata). Other JSON is charged separately.
def trialUnits : Nat :=
  2 * 2000 + 64 + 2 * 128 + 2048 + 71 + 32 * 512 + 32 * 160 +
  4 * 512 + 3 * 64 + 128 + 2048 + 16 + 160

theorem receipt_fits (trials bytes : Nat) (count : trials ≤ 2)
    (encoded : bytes ≤ 4096 + trials * (6 * trialUnits + 8192)) :
    bytes ≤ 512 * 1024 := by
  unfold trialUnits at encoded
  omega

-- At most 384 non-note bytes per generated decision, including a 128-byte ID,
-- a UUID, timestamp, fixed enum values and JSON structure. 1 KiB for the session.
theorem session_fits (decisions bytes : Nat) (count : decisions ≤ 400)
    (encoded : bytes ≤ 1024 + decisions * (6 * 800 + 384)) :
    bytes ≤ 2 * 1024 * 1024 := by
  omega

-- A3. Each route is compared by the same parsed pathname used for live navigation.
-- Distinct journeys in a guide share one origin. Additional dependency keys may
-- broaden the plan, and cannot undo a shared route.
def focused (otherwiseEligible : Bool) (paths other : List String) : Bool :=
  otherwiseEligible && !(other.any fun path => paths.contains path)

theorem shared_path_forces_full (pathname : String → String)
    (left right extraLeft extraRight : List String) (eligible : Bool) {a b : String}
    (ha : a ∈ left) (hb : b ∈ right) (same : pathname a = pathname b) :
    focused eligible (left.map pathname ++ extraLeft) (right.map pathname ++ extraRight) = false := by
  have hit : (right.map pathname ++ extraRight).any
      (fun p => (left.map pathname ++ extraLeft).contains p) = true := by
    apply List.any_eq_true.mpr
    refine ⟨pathname b, List.mem_append_left _ (List.mem_map.mpr ⟨b, hb, rfl⟩), ?_⟩
    apply List.contains_iff_mem.mpr
    exact List.mem_append_left _ (List.mem_map.mpr ⟨a, ha, same⟩)
  unfold focused
  rw [hit]
  simp

-- A4. Visibility covers the rendered box, opacity and center hit test.
-- On the same snapshot both checks require one exact rendered text value.
def liveText (visible : Bool) (texts : List String) (expected : String) : Bool :=
  visible && texts.length == 1 && texts.head? == some expected

def regressionText (visible : Bool) (texts : List String) (expected : String) : Bool :=
  match texts with
  | [actual] => visible && actual == expected
  | _ => false

theorem exact_text_agreement (visible : Bool) (texts : List String) (expected : String) :
    regressionText visible texts expected = true ↔ liveText visible texts expected = true := by
  cases texts with
  | nil => simp [regressionText, liveText]
  | cons first rest => cases rest <;> simp [regressionText, liveText]

theorem two_text_passes (v w : Bool) (left right : List String) (expected : String)
    (a : regressionText v left expected = true) (b : regressionText w right expected = true) :
    liveText v left expected = true ∧ liveText w right expected = true :=
  ⟨(exact_text_agreement _ _ _).mp a, (exact_text_agreement _ _ _).mp b⟩

-- A5. The final timestamp is the one returned. The clock may change during I/O.
def approval (checked start finish : Nat) (routesPassed : Bool) : Option Nat :=
  let deadline := checked + 30 * 60000
  if start > deadline then none
  else if !routesPassed then none
  else if finish < checked ∨ finish > deadline then none
  else some finish

theorem approval_fresh (checked start finish issued : Nat) (routesPassed : Bool)
    (success : approval checked start finish routesPassed = some issued) :
    routesPassed = true ∧ issued = finish ∧ checked ≤ issued ∧ issued - checked ≤ 1800000 := by
  cases routesPassed <;> simp [approval] at success ⊢
  omega

def decisionsFresh (atTime : Nat) (decisions : List Nat) : Bool :=
  decisions.all fun observed => decide (observed ≤ atTime ∧ atTime - observed < 7 * 86400000)

theorem accepted_decisions_fresh (start finish : Nat) (decisions : List Nat)
    (saved : decisionsFresh start decisions && decisionsFresh finish decisions) :
    ∀ d ∈ decisions, d ≤ finish ∧ finish < d + 604800000 := by
  simp [decisionsFresh, List.all_eq_true] at saved
  intro d mem
  have h := saved.2 d mem
  omega

end Acceptance
