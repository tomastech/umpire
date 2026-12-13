---- MODULE OperationRecovery ----

EXTENDS Naturals

CONSTANT AllowReplay

VARIABLES owner, receipt, preflight, dispatches, pending, applied, matched, successorSent

vars == <<owner, receipt, preflight, dispatches, pending, applied, matched, successorSent>>

Init == owner = "A" /\ receipt = "prepared" /\ preflight = FALSE /\ dispatches = 0 /\ pending = FALSE /\ applied = FALSE /\ matched = FALSE /\ successorSent = FALSE

Preflight ==
  /\ owner = "A"
  /\ receipt = "prepared"
  /\ preflight = FALSE
  /\ preflight' = TRUE
  /\ UNCHANGED <<owner, receipt, dispatches, pending, applied, matched, successorSent>>

Dispatch ==
  /\ receipt = "prepared"
  /\ preflight = TRUE
  /\ dispatches = 0
  /\ receipt' = "running"
  /\ preflight' = FALSE
  /\ dispatches' = 1
  /\ pending' = TRUE
  /\ UNCHANGED <<owner, applied, matched, successorSent>>

LoseResponse ==
  /\ receipt = "running"
  /\ receipt' = "uncertain"
  /\ UNCHANGED <<owner, preflight, dispatches, pending, applied, matched, successorSent>>

ApplyRemote ==
  /\ pending = TRUE
  /\ pending' = FALSE
  /\ applied' = TRUE
  /\ UNCHANGED <<owner, receipt, preflight, dispatches, matched, successorSent>>

ObserveEffect ==
  /\ applied = TRUE
  /\ receipt \in {"running", "uncertain"}
  /\ matched' = TRUE
  /\ receipt' = "succeeded"
  /\ UNCHANGED <<owner, preflight, dispatches, pending, applied, successorSent>>

Expire ==
  /\ owner = "A"
  /\ owner' = "expired"
  /\ UNCHANGED <<receipt, preflight, dispatches, pending, applied, matched, successorSent>>

Takeover ==
  /\ owner = "expired"
  /\ owner' = "B"
  /\ UNCHANGED <<receipt, preflight, dispatches, pending, applied, matched, successorSent>>

SuccessorDispatch ==
  /\ owner = "B"
  /\ applied = FALSE
  /\ successorSent = FALSE
  /\ successorSent' = TRUE
  /\ UNCHANGED <<owner, receipt, preflight, dispatches, pending, applied, matched>>

Redispatch ==
  /\ AllowReplay
  /\ owner = "A"
  /\ receipt = "uncertain"
  /\ dispatches = 1
  /\ receipt' = "running"
  /\ dispatches' = 2
  /\ pending' = TRUE
  /\ UNCHANGED <<owner, preflight, applied, matched, successorSent>>

Next == Preflight \/ Dispatch \/ LoseResponse \/ ApplyRemote \/ ObserveEffect \/ Expire \/ Takeover \/ SuccessorDispatch \/ Redispatch

Spec == Init /\ [][Next]_vars

AtMostOnce == dispatches <= 1

Confirmed == receipt = "succeeded" => matched

====

