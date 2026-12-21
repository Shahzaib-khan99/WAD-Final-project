# SmartAI Library — Important AI Prompts

This file records only the AI-assisted parts that were difficult or important to implement. Routine HTML, CSS, basic JavaScript, and manual configuration work is not listed here.

## 1. Gemini Study Agent

> Build a server-side Google Gemini study agent for SmartAI Library. Read the API key and model from environment variables, never expose the key in browser JavaScript, accept a student's question, selected book, recent conversation and a short summary of the saved shelf, then return the model's answer to the Study Hub. Use beginner-friendly English, short explanations and simple examples. Provide a separate quiz mode that creates exactly five multiple-choice questions with four options and an answer key. Handle missing keys, invalid keys, quota limits, model errors, timeouts and network failures with clear messages.

## 2. Library Catalogue Tool for the Agent

> Add a Gemini function-calling tool named `search_library_books`. It must search the website's actual 32-book catalogue by title, author, category or topic. When Gemini requests this tool, run the search on the server, return matching book details to Gemini, and let Gemini write the final recommendation. Keep the function-call and function-response steps valid for the Gemini `generateContent` API.

## 3. Study Hub Chat Reliability

> Connect the Study Hub chat form to the server-side Gemini route. Show the user's message immediately, display a typing state while the request runs, disable duplicate submissions, preserve recent chat context, provide a retry action after errors, and show clear connection status. Keep the code readable for a beginner's viva and do not display fake AI answers when the API is unavailable.

## 4. Difficult Integration Checks

> Create tests for the Gemini route that simulate a normal answer, a `search_library_books` function call followed by the final answer, and an invalid API key. Create a separate live diagnostic script that reads `.env.local`, sends a small request to the selected Gemini model, hides the API key in output, and explains common provider errors.

## 5. Agent System Prompt

The following instruction is sent to Gemini for each Study Hub request:

> You are SmartAI Library, a friendly study tutor for school and university learners. Use simple English. Explain difficult terms and give a short example when useful. For programming questions, explain the idea step by step and use beginner-friendly code. Use the selected book and shelf details as context. Do not claim to have read a full book when only its catalogue summary is available. Never invent page numbers, quotations, authors, editions or book details. When a student asks for a recommendation from this library, use the `search_library_books` function first. Keep answers focused and clear. For quizzes, create exactly five multiple-choice questions with four options each, then give the answer key and short explanations. Give the answer and a concise explanation. Do not reveal private reasoning.
