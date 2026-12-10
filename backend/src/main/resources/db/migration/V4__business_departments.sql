-- The office becomes a company: business departments instead of technical groups.
-- Agents keep their ids, aliases and live state; only their department changes.

insert into department (id, name, color, mascot, sort_order) values
    ('dir',  'Dirección',         '#6b4eff', 'Maestro', 1),
    ('dev',  'Programación',      '#16924d', 'Tuerca',  2),
    ('sis',  'Sistemas',          '#0b8590', 'Auri',    3),
    ('fin',  'Finanzas',          '#d9a400', 'Cuenta',  4),
    ('mkt',  'Marketing',         '#c92a7c', 'Chispa',  5),
    ('leg',  'Legal',             '#8a5a3c', 'Sello',   6),
    ('ven',  'Ventas y clientes', '#f27420', 'Buzón',   7),
    ('rrhh', 'Recursos humanos',  '#1f6feb', 'Pista',   8);

update agent set department_id = 'dir'  where id in ('claude', 'plan', 'atlassian');
update agent set department_id = 'dev'  where id in ('general-purpose', 'explore', 'web-artifacts', 'skill-creator', 'code-review', 'security-review', 'simplify');
update agent set department_id = 'sis'  where id in ('update-config', 'statusline', 'claude-api', 'loop', 'sentinel');
update agent set department_id = 'fin'  where id in ('xlsx', 'dataviz', 'reports');
update agent set department_id = 'mkt'  where id in ('canvas', 'pptx', 'deep-research', 'web-fetch', 'artifacts');
update agent set department_id = 'leg'  where id in ('docx', 'pdf', 'contracts');
update agent set department_id = 'ven'  where id in ('gmail', 'mail-drafter', 'voice-desk');
update agent set department_id = 'rrhh' where id in ('guide', 'docs', 'doc-writer');

-- Any agent added locally and not listed above lands in Dirección rather than blocking the delete.
update agent set department_id = 'dir' where department_id in ('orq', 'inv', 'ing', 'cal', 'sop', 'com', 'doc', 'aut');
delete from department where id in ('orq', 'inv', 'ing', 'cal', 'sop', 'com', 'doc', 'aut');

-- Who asked: the agent that started a subagent or called a skill or connector.
alter table agent_event add column from_agent_id varchar(64) references agent (id) on delete set null;
