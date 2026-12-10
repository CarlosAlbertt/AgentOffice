-- Catalog of departments and agents, plus the activity log fed by Claude Code hooks.

create table department (
    id          varchar(32) primary key,
    name        varchar(80) not null,
    color       varchar(7)  not null check (color ~ '^#[0-9a-f]{6}$'),
    mascot      varchar(40) not null,
    sort_order  integer     not null
);

create table agent (
    id                varchar(64)  primary key,
    name              varchar(80)  not null,
    handle            varchar(80)  not null unique,
    department_id     varchar(32)  not null references department (id),
    kind              varchar(16)  not null check (kind in ('SUBAGENT', 'SKILL', 'MCP', 'PLANNED')),
    status            varchar(16)  not null default 'IDLE'
                      check (status in ('IDLE', 'WORKING', 'WAITING', 'ERROR', 'OFFLINE')),
    current_task      varchar(200),
    session_id        varchar(100),
    status_changed_at timestamptz  not null default now()
);

create index idx_agent_department on agent (department_id);
create index idx_agent_session on agent (session_id);

-- Names that Claude Code uses for an agent: subagent type, skill name or MCP server name (lowercase).
create table agent_alias (
    alias    varchar(120) primary key,
    agent_id varchar(64)  not null references agent (id) on delete cascade
);

create table agent_event (
    id          bigserial    primary key,
    agent_id    varchar(64)  not null references agent (id) on delete cascade,
    session_id  varchar(100),
    hook_event  varchar(40)  not null,
    tool_name   varchar(120),
    summary     varchar(200),
    status      varchar(16)  not null,
    created_at  timestamptz  not null default now()
);

create index idx_agent_event_created on agent_event (created_at desc);
