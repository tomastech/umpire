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

RecordRunning ==
  /\ owner = "A"
  /\ receipt = "prepared"
  /\ preflight = TRUE
  /\ receipt' = "running"
  /\ UNCHANGED <<owner, preflight, dispatches, pending, applied, matched, successorSent>>

Dispatch ==
  /\ owner = "A"
  /\ receipt = "running"
  /\ preflight = TRUE
  /\ dispatches = 0
  /\ preflight' = FALSE
  /\ dispatches' = 1
  /\ pending' = TRUE
  /\ UNCHANGED <<owner, receipt, applied, matched, successorSent>>

RejectExpired ==
  /\ owner \in {"expired", "B"}
  /\ receipt = "running"
  /\ dispatches = 0
  /\ receipt' = "failed"
  /\ UNCHANGED <<owner, preflight, dispatches, pending, applied, matched, successorSent>>

CrashBeforeSend ==
  /\ receipt = "running"
  /\ dispatches = 0
  /\ receipt' = "uncertain"
  /\ preflight' = FALSE
  /\ UNCHANGED <<owner, dispatches, pending, applied, matched, successorSent>>

LoseResponse ==
  /\ receipt = "running"
  /\ dispatches = 1
  /\ receipt' = "uncertain"
  /\ UNCHANGED <<owner, preflight, dispatches, pending, applied, matched, successorSent>>

ApplyRemote ==
  /\ pending = TRUE
  /\ pending' = FALSE
  /\ applied' = TRUE
  /\ UNCHANGED <<owner, receipt, preflight, dispatches, matched, successorSent>>

ObserveEffect ==
  /\ applied = TRUE
  /\ receipt = "running"
  /\ dispatches = 1
  /\ matched' = TRUE
  /\ receipt' = "succeeded"
  /\ UNCHANGED <<owner, preflight, dispatches, pending, applied, successorSent>>

RecoverEffect ==
  /\ applied = TRUE
  /\ receipt = "uncertain"
  /\ matched' = TRUE
  /\ receipt' = "succeeded"
  /\ UNCHANGED <<owner, preflight, dispatches, pending, applied, successorSent>>

Expire ==
  /\ owner = "A"
  /\ owner' = "expired"
  /\ preflight' = FALSE
  /\ UNCHANGED <<receipt, dispatches, pending, applied, matched, successorSent>>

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

ApplySuccessor ==
  /\ successorSent = TRUE
  /\ applied = FALSE
  /\ applied' = TRUE
  /\ UNCHANGED <<owner, receipt, preflight, dispatches, pending, matched, successorSent>>

Redispatch ==
  /\ AllowReplay
  /\ owner = "A"
  /\ receipt = "uncertain"
  /\ dispatches = 1
  /\ receipt' = "running"
  /\ dispatches' = 2
  /\ pending' = TRUE
  /\ UNCHANGED <<owner, preflight, applied, matched, successorSent>>

Next == Preflight \/ RecordRunning \/ Dispatch \/ RejectExpired \/ CrashBeforeSend \/ LoseResponse \/ ApplyRemote \/ ObserveEffect \/ RecoverEffect \/ Expire \/ Takeover \/ SuccessorDispatch \/ ApplySuccessor \/ Redispatch

Spec == Init /\ [][Next]_vars

AtMostOnce == dispatches <= 1

Confirmed == receipt = "succeeded" => (matched /\ applied)

FreshPreflight == preflight => owner = "A"

NoSendFailure == receipt = "failed" => dispatches = 0

FirstDispatchAuthorized == [][(dispatches = 0 /\ dispatches' > 0) => (owner = "A" /\ preflight)]_vars

====

