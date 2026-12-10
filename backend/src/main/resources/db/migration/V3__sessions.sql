-- One row per Claude Code session, labelled with the project folder name (never the full path).
create table claude_session (
    id           varchar(100) primary key,
    project      varchar(80),
    started_at   timestamptz  not null,
    last_seen_at timestamptz  not null
);
create index idx_claude_session_last_seen on claude_session (last_seen_at);

-- What each agent is doing in each session. The agent's visible status is an aggregate of these.
create table agent_session_state (
    agent_id          varchar(64)  not null references agent (id) on delete cascade,
    session_id        varchar(100) not null references claude_session (id) on delete cascade,
    status            varchar(16)  not null check (status in ('IDLE', 'WORKING', 'WAITING', 'ERROR')),
    current_task      varchar(200),
    status_changed_at timestamptz  not null,
    primary key (agent_id, session_id)
);
create index idx_agent_session_state_session on agent_session_state (session_id);
create index idx_agent_session_state_status on agent_session_state (status, status_changed_at);

alter table agent_event add column project varchar(80);

-- Statuses written before sessions existed have no session behind them: start clean.
update agent set status = 'IDLE', current_task = null, session_id = null
where kind <> 'PLANNED' and status in ('WORKING', 'WAITING', 'ERROR');
