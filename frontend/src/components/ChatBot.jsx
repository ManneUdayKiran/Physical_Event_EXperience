/**
 * ChatBot.jsx
 * AI-style chatbot that answers crowd management queries using live zone data.
 *
 * No external AI API required — uses rule-based NLP on live socket data.
 * Answers questions like:
 *  - "Which gate is least crowded?"
 *  - "Where should I go for food?"
 *  - "Is the north stand full?"
 *  - "Best route from entrance to south stand?"
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  Box, Typography, TextField, IconButton, Paper,
  Avatar, Chip, Collapse
} from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import SmartToyIcon from '@mui/icons-material/SmartToy';
import PersonIcon from '@mui/icons-material/Person';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import { densityToLabel } from '../utils/colorUtils';

/** Process a user query against live zone data */
function processQuery(query, zones) {
  const q = query.toLowerCase().trim();
  if (!zones.length) return "I'm still loading zone data. Please wait a moment!";

  // ── Helper functions ───────────────────────────────────
  const sorted = [...zones].sort((a, b) => a.densityPercent - b.densityPercent);
  const leastCrowded = sorted[0];
  const mostCrowded  = sorted[sorted.length - 1];

  const byType = (type) => zones.filter(z => z.type === type);

  // ── Intent matching ────────────────────────────────────

  // "least crowded" queries
  if (q.includes('least crowded') || q.includes('emptiest') || q.includes('least busy')) {
    if (q.includes('gate') || q.includes('entrance')) {
      const entrances = byType('entrance').sort((a, b) => a.densityPercent - b.densityPercent);
      const best = entrances[0];
      return `🚪 The least crowded entrance is **${best.name}** at only **${best.densityPercent}%** capacity. I recommend heading there now!`;
    }
    if (q.includes('food') || q.includes('facilit') || q.includes('drink') || q.includes('toilet')) {
      const facs = byType('facility').sort((a, b) => a.densityPercent - b.densityPercent);
      const best = facs[0];
      return `🍔 **${best.name}** is the quietest facility area right now at **${best.densityPercent}%** capacity. Go now to avoid the rush!`;
    }
    if (q.includes('stand') || q.includes('seat')) {
      const stands = byType('stand').sort((a, b) => a.densityPercent - b.densityPercent);
      const best = stands[0];
      return `💺 **${best.name}** has the most available space at **${best.densityPercent}%** — ${densityToLabel(best.densityPercent)} crowd.`;
    }
    return `📊 The least crowded zone overall is **${leastCrowded.name}** at **${leastCrowded.densityPercent}%** capacity. ${densityToLabel(leastCrowded.densityPercent)} traffic.`;
  }

  // "most crowded" queries
  if (q.includes('most crowded') || q.includes('busiest') || q.includes('avoid')) {
    return `⚠️ The most crowded zone right now is **${mostCrowded.name}** at **${mostCrowded.densityPercent}%** capacity. I'd recommend avoiding it for the next few minutes.`;
  }

  // Status of specific zone types
  if (q.includes('entrance') || q.includes('gate')) {
    const entrances = byType('entrance');
    const info = entrances.map(e => `• ${e.name}: ${e.densityPercent}%`).join('\n');
    return `🚪 **Entrance Status:**\n${info}\n\nBest choice: ${entrances.sort((a,b)=>a.densityPercent-b.densityPercent)[0].name}`;
  }

  if (q.includes('north stand') || q.includes('n stand')) {
    const zone = zones.find(z => z.zoneId === 'stand-north');
    if (zone) return `🏟️ **North Stand** is at **${zone.densityPercent}%** capacity — ${densityToLabel(zone.densityPercent)} crowd with ${zone.currentCount.toLocaleString()} people.`;
  }

  if (q.includes('south stand') || q.includes('s stand')) {
    const zone = zones.find(z => z.zoneId === 'stand-south');
    if (zone) return `🏟️ **South Stand** is at **${zone.densityPercent}%** capacity — ${densityToLabel(zone.densityPercent)} crowd with ${zone.currentCount.toLocaleString()} people.`;
  }

  if (q.includes('concourse')) {
    const concourses = byType('concourse').sort((a, b) => a.densityPercent - b.densityPercent);
    const best = concourses[0];
    const info = concourses.map(c => `• ${c.name}: ${c.densityPercent}% (${densityToLabel(c.densityPercent)})`).join('\n');
    return `🏃 **Concourse Status:**\n${info}\n\nBest concourse right now: **${best.name}**`;
  }

  if (q.includes('overview') || q.includes('summary') || q.includes('status')) {
    const total = zones.reduce((s,z) => s + z.currentCount, 0);
    const cap   = zones.reduce((s,z) => s + z.maxCapacity, 0);
    const critical = zones.filter(z => z.status === 'critical').map(z => z.name);
    let summary = `📊 **Venue Summary**\nTotal crowd: ${total.toLocaleString()} / ${cap.toLocaleString()} (${Math.round(total/cap*100)}%)`;
    if (critical.length > 0) {
      summary += `\n\n⚠️ Critical zones: ${critical.join(', ')}`;
    } else {
      summary += `\n\n✅ No zones are critically crowded.`;
    }
    return summary;
  }

  if (q.includes('halftime') || q.includes('half time') || q.includes('break')) {
    const facs = byType('facility').sort((a, b) => a.densityPercent - b.densityPercent);
    return `⏰ During halftime, facilities and concourses get very busy! Right now the quietest option is **${facs[0].name}** at ${facs[0].densityPercent}%. I'd advise going now before the whistle!`;
  }

  if (q.includes('safe') || q.includes('emergency') || q.includes('exit')) {
    const entrances = byType('entrance').sort((a, b) => a.densityPercent - b.densityPercent);
    return `🚨 In case of emergency, the clearest exit is **${entrances[0].name}** at **${entrances[0].densityPercent}%** congestion. Please follow steward instructions.`;
  }

  if (q.includes('hello') || q.includes('hi') || q.includes('hey')) {
    return `👋 Hi there! I'm **CrowdBot**, your smart stadium assistant. I can tell you about crowd levels, best routes, and help you navigate the venue. Try asking: "Which gate is least crowded?"`;
  }

  if (q.includes('help') || q.includes('what can you')) {
    return `🤖 **I can help with:**\n• "Which gate is least crowded?"\n• "Show venue overview"\n• "Where to get food?"\n• "Is the North Stand full?"\n• "Which concourse is busiest?"\n• "What to avoid right now?"`;
  }

  // Fallback
  return `🤔 I'm not sure about that. Try asking about crowd levels, entrances, stands, or facilities. Type "help" for examples!`;
}

/** Format message text with basic markdown */
function MessageText({ text }) {
  return (
    <Typography
      variant="body2"
      sx={{
        color: 'rgba(255,255,255,0.85)',
        lineHeight: 1.6,
        whiteSpace: 'pre-line',
        '& strong': { color: '#00E5FF' },
      }}
      dangerouslySetInnerHTML={{
        __html: text
          .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
          .replace(/\n/g, '<br/>'),
      }}
    />
  );
}

const QUICK_QUESTIONS = [
  'Which gate is least crowded?',
  'Show venue overview',
  'Where to get food?',
  'What to avoid now?',
];

export default function ChatBot({ zones = [] }) {
  const [messages, setMessages] = useState([
    {
      id: 1,
      role: 'bot',
      text: `👋 Hi! I'm **CrowdBot**. Ask me about crowd levels, best routes, and how to navigate the stadium!`,
      time: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [expanded, setExpanded] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, expanded]);

  const sendMessage = (text) => {
    const userText = text || input.trim();
    if (!userText) return;

    const userMsg = { id: Date.now(), role: 'user', text: userText, time: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');

    // Simulate bot "thinking" delay
    setTimeout(() => {
      const response = processQuery(userText, zones);
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        role: 'bot',
        text: response,
        time: new Date(),
      }]);
    }, 600);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <Box>
      {/* Header / toggle */}
      <Box
        onClick={() => setExpanded(p => !p)}
        sx={{
          display: 'flex', alignItems: 'center', gap: 1.5,
          cursor: 'pointer', mb: expanded ? 2 : 0,
        }}
      >
        <Avatar sx={{ bgcolor: 'rgba(0,229,255,0.15)', width: 32, height: 32 }}>
          <SmartToyIcon sx={{ color: '#00E5FF', fontSize: 18 }} />
        </Avatar>
        <Box sx={{ flex: 1 }}>
          <Typography variant="subtitle1" fontWeight={700} sx={{ color: '#e2e8f0', lineHeight: 1 }}>
            CrowdBot Assistant
          </Typography>
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)' }}>
            Ask me about crowd levels & routing
          </Typography>
        </Box>
        {expanded ? <KeyboardArrowUpIcon sx={{ color: 'rgba(255,255,255,0.4)' }} /> : <KeyboardArrowDownIcon sx={{ color: 'rgba(255,255,255,0.4)' }} />}
      </Box>

      <Collapse in={expanded}>
        {/* Quick questions */}
        <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mb: 1.5 }}>
          {QUICK_QUESTIONS.map(q => (
            <Chip
              key={q}
              label={q}
              size="small"
              onClick={() => sendMessage(q)}
              sx={{
                background: 'rgba(0,229,255,0.08)',
                border: '1px solid rgba(0,229,255,0.2)',
                color: 'rgba(0,229,255,0.8)',
                fontSize: '0.65rem',
                cursor: 'pointer',
                '&:hover': { background: 'rgba(0,229,255,0.15)' },
              }}
            />
          ))}
        </Box>

        {/* Message list */}
        <Box
          sx={{
            height: 220,
            overflowY: 'auto',
            mb: 1.5,
            pr: 0.5,
            '&::-webkit-scrollbar': { width: 3 },
            '&::-webkit-scrollbar-thumb': { background: 'rgba(255,255,255,0.1)', borderRadius: 2 },
          }}
        >
          {messages.map(msg => (
            <Box
              key={msg.id}
              sx={{
                display: 'flex',
                gap: 1,
                mb: 1.5,
                flexDirection: msg.role === 'user' ? 'row-reverse' : 'row',
              }}
            >
              <Avatar
                sx={{
                  width: 26, height: 26, flexShrink: 0,
                  bgcolor: msg.role === 'bot' ? 'rgba(0,229,255,0.15)' : 'rgba(99,102,241,0.2)',
                }}
              >
                {msg.role === 'bot'
                  ? <SmartToyIcon sx={{ fontSize: 14, color: '#00E5FF' }} />
                  : <PersonIcon sx={{ fontSize: 14, color: '#818cf8' }} />}
              </Avatar>
              <Paper
                sx={{
                  p: 1.25,
                  maxWidth: '85%',
                  borderRadius: 2,
                  background: msg.role === 'bot'
                    ? 'rgba(0,229,255,0.06)'
                    : 'rgba(99,102,241,0.12)',
                  border: msg.role === 'bot'
                    ? '1px solid rgba(0,229,255,0.15)'
                    : '1px solid rgba(99,102,241,0.2)',
                }}
              >
                <MessageText text={msg.text} />
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.25)', display: 'block', mt: 0.5, textAlign: 'right', fontSize: '0.6rem' }}>
                  {msg.time.toLocaleTimeString()}
                </Typography>
              </Paper>
            </Box>
          ))}
          <div ref={messagesEndRef} />
        </Box>

        {/* Input */}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <TextField
            fullWidth
            size="small"
            placeholder="Ask about crowd levels..."
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            sx={{
              '& .MuiOutlinedInput-root': {
                color: '#e2e8f0',
                fontSize: '0.8rem',
                '& fieldset': { borderColor: 'rgba(255,255,255,0.12)' },
                '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.25)' },
                '&.Mui-focused fieldset': { borderColor: '#00E5FF' },
              },
            }}
          />
          <IconButton
            onClick={() => sendMessage()}
            disabled={!input.trim()}
            sx={{
              background: 'rgba(0,229,255,0.15)',
              color: '#00E5FF',
              '&:hover': { background: 'rgba(0,229,255,0.25)' },
              '&:disabled': { color: 'rgba(255,255,255,0.2)' },
            }}
          >
            <SendIcon fontSize="small" />
          </IconButton>
        </Box>
      </Collapse>
    </Box>
  );
}
