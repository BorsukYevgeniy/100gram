'use client';

import { FormEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Image from 'next/image';
import {
	ChatMessage,
	ConnectionState,
	Reaction,
	ReactionOption,
} from './chat-types';
import { fileProxyUrl, getReactionSummary } from './chat-utils';
import ChatMessageAttachment from './chat-message-attachment';

type ChatMessageListProps = {
	messages: ChatMessage[];
	messageScrollTrigger: number;
	messageNavigationRequest: { messageId: number; sequence: number } | null;
	currentUserId: number | null;
	connection: ConnectionState;
	editingMessageId: number | null;
	editText: string;
	pendingReactionMessageIds: Set<number>;
	savedMessageIds: Set<number>;
	pendingSavedMessageIds: Set<number>;
	availableReactionOptions: ReactionOption[];
	onUpdateMessage: (event: FormEvent<HTMLFormElement>) => void;
	onEditTextChange: (value: string) => void;
	onCancelEdit: () => void;
	onStartEdit: (message: ChatMessage) => void;
	onDelete: (messageId: number) => void;
	onDeleteForMe: (messageId: number) => void;
	onTogglePin: (message: ChatMessage) => void;
	onToggleSaved: (message: ChatMessage) => void;
	pendingPinnedMessageIds: Set<number>;
	onToggleReaction: (message: ChatMessage, reaction: Reaction) => void;
	onOpenUserProfile: (userId: number) => void;
	onNavigateToMessage: (messageId: number) => void;
	onReply: (message: ChatMessage) => void;
};

function ChatMessageAvatar({
	avatarName,
	nickname,
	onClick,
}: {
	avatarName: string | null;
	nickname: string;
	onClick: () => void;
}) {
	const [imageFailed, setImageFailed] = useState(false);

	return (
		<button
			className="messenger-message-avatar"
			type="button"
			aria-label={`Відкрити профіль: ${nickname}`}
			title={`Профіль: ${nickname}`}
			onClick={onClick}
		>
			{avatarName && !imageFailed ? (
				<Image
					src={fileProxyUrl(avatarName, 'users')}
					alt=""
					width={36}
					height={36}
					unoptimized
					onError={() => setImageFailed(true)}
				/>
			) : (
				nickname.slice(0, 1).toLocaleUpperCase('uk-UA')
			)}
		</button>
	);
}

export default function ChatMessageList({
	messages,
	messageScrollTrigger,
	messageNavigationRequest,
	currentUserId,
	connection,
	editingMessageId,
	editText,
	pendingReactionMessageIds,
	pendingPinnedMessageIds,
	savedMessageIds,
	pendingSavedMessageIds,
	availableReactionOptions,
	onUpdateMessage,
	onEditTextChange,
	onCancelEdit,
	onStartEdit,
	onDelete,
	onDeleteForMe,
	onTogglePin,
	onToggleSaved,
	onToggleReaction,
	onOpenUserProfile,
	onNavigateToMessage,
	onReply,
}: ChatMessageListProps) {
	const messagesContainerRef = useRef<HTMLDivElement>(null);
	const openMessageMenuRef = useRef<HTMLDivElement>(null);
	const highlightTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const previousScrollTrigger = useRef(messageScrollTrigger);
	const [openDeleteMenuId, setOpenDeleteMenuId] = useState<number | null>(null);
	const [menuOpensDown, setMenuOpensDown] = useState(false);

	useLayoutEffect(() => {
		if (openDeleteMenuId === null) return;

		const menu = openMessageMenuRef.current?.querySelector<HTMLElement>(
			'.messenger-message-menu-options',
		);
		const messagesBounds = messagesContainerRef.current?.getBoundingClientRect();
		if (!menu || !messagesBounds) return;

		setMenuOpensDown(menu.getBoundingClientRect().top < messagesBounds.top);
	}, [openDeleteMenuId]);

	useEffect(() => {
		if (openDeleteMenuId === null) return;

		const closeMenuOnOutsidePointerDown = (event: PointerEvent) => {
			if (
				event.target instanceof Node &&
				openMessageMenuRef.current?.contains(event.target)
			) {
				return;
			}
			setOpenDeleteMenuId(null);
		};

		document.addEventListener('pointerdown', closeMenuOnOutsidePointerDown);
		return () =>
			document.removeEventListener('pointerdown', closeMenuOnOutsidePointerDown);
	}, [openDeleteMenuId]);

	useEffect(() => {
		if (previousScrollTrigger.current === messageScrollTrigger) return;
		previousScrollTrigger.current = messageScrollTrigger;
		messagesContainerRef.current?.scrollTo({
			top: messagesContainerRef.current.scrollHeight,
			behavior: 'smooth',
		});
	}, [messageScrollTrigger]);

	useEffect(() => {
		if (!messageNavigationRequest) return;
		const element = messagesContainerRef.current?.querySelector<HTMLElement>(
			`[data-message-id="${messageNavigationRequest.messageId}"]`,
		);
		if (!element) return;

		element.scrollIntoView({ behavior: 'smooth', block: 'center' });
		element.classList.add('messenger-message-navigation-target');
		if (highlightTimeoutRef.current !== null) {
			clearTimeout(highlightTimeoutRef.current);
		}
		highlightTimeoutRef.current = setTimeout(() => {
			element.classList.remove('messenger-message-navigation-target');
			highlightTimeoutRef.current = null;
		}, 1800);
	}, [messageNavigationRequest]);

	useEffect(
		() => () => {
			if (highlightTimeoutRef.current !== null) {
				clearTimeout(highlightTimeoutRef.current);
			}
		},
		[],
	);

	const visibleMessages = messages.filter((message) => !message.isDeletedForMe);
	const pinnedMessages = visibleMessages.filter((message) => message.isPinned);

	if (visibleMessages.length === 0) {
		return (
			<div
				className="messenger-messages"
				aria-live="polite"
				ref={messagesContainerRef}
			>
				<div className="messenger-no-messages">
					<span aria-hidden="true">✉</span>
					<p>
						{messages.length > 0
							? 'Усі повідомлення приховані для вас'
							: 'Повідомлень поки немає'}
					</p>
					{messages.length === 0 && <span>Напишіть першим</span>}
				</div>
			</div>
		);
	}

	return (
		<>
			{pinnedMessages.length > 0 && (
				<aside
					className="messenger-pinned-messages"
					aria-label="Закріплені повідомлення"
				>
					<strong>Закріплені</strong>
					<div className="messenger-pinned-message-list">
						{pinnedMessages.map((message) => (
							<button
								className="messenger-pinned-message"
								type="button"
								key={message.id}
								onClick={() => {
									const element =
										messagesContainerRef.current?.querySelector<HTMLElement>(
											`[data-message-id="${message.id}"]`,
										);
									element?.scrollIntoView({
										behavior: 'smooth',
										block: 'center',
									});
								}}
							>
								<span>{message.user.nickname}</span>
								<span>{message.text || 'Вкладення'}</span>
							</button>
						))}
					</div>
				</aside>
			)}
			<div
				className="messenger-messages"
				aria-live="polite"
				ref={messagesContainerRef}
			>
				{visibleMessages.map((message) => {
					const isOwnMessage = message.user.id === currentUserId;
					const repliedToMessage = message.replyId
						? messages.find((item) => item.id === message.replyId)
						: undefined;
					return (
						<article
							className={`messenger-message${isOwnMessage ? ' own' : ''}${message.files.length > 0 ? ' has-attachments' : ''}${openDeleteMenuId === message.id ? ' menu-open' : ''}${openDeleteMenuId === message.id && menuOpensDown ? ' menu-open-down' : ''}`}
							key={message.id}
							data-message-id={message.id}
						>
						<ChatMessageAvatar
							avatarName={message.user.avatarName}
							nickname={message.user.nickname}
							onClick={() => onOpenUserProfile(message.user.id)}
						/>
						<div className="messenger-message-bubble">
							{!isOwnMessage && (
								<strong className="messenger-sender">
									{message.user.nickname}
								</strong>
							)}
							{message.replyId !== null && (
								<button
									className="messenger-message-reply"
									type="button"
									aria-label={`Перейти до повідомлення від ${repliedToMessage?.user.nickname ?? 'користувача'}`}
									title="Перейти до повідомлення"
									onClick={() => {
										if (message.replyId !== null) {
											onNavigateToMessage(message.replyId);
										}
									}}
									disabled={repliedToMessage?.isDeletedForMe}
								>
									<strong>
										{repliedToMessage?.user.nickname ??
											'Відповідь на повідомлення'}
									</strong>
									<p>
										{repliedToMessage
											? repliedToMessage.isDeletedForMe
												? 'Повідомлення приховане'
												: repliedToMessage.text || 'Вкладення'
											: 'Повідомлення не завантажено'}
									</p>
								</button>
							)}
							{editingMessageId === message.id ? (
								<form className="chat-edit-form" onSubmit={onUpdateMessage}>
									<input
										aria-label="Текст повідомлення"
										value={editText}
										maxLength={3000}
										onChange={(event) => onEditTextChange(event.target.value)}
										required
									/>
									<button className="button button-soft" type="submit">
										Зберегти
									</button>
									<button
										className="button button-quiet"
										type="button"
										onClick={onCancelEdit}
									>
										Скасувати
									</button>
								</form>
							) : (
								<div className="messenger-message-content">
									<p className="messenger-message-text">{message.text}</p>
									<div
										className="messenger-message-menu"
										ref={
											openDeleteMenuId === message.id
												? openMessageMenuRef
												: null
										}
									>
										<button
											className="messenger-message-menu-trigger"
											type="button"
											aria-label="Дії з повідомленням"
											aria-haspopup="menu"
											aria-expanded={openDeleteMenuId === message.id}
											disabled={
												connection !== 'connected' ||
												(!!message.isPinned &&
													pendingPinnedMessageIds.has(message.id))
											}
											onClick={() => {
												setMenuOpensDown(false);
												setOpenDeleteMenuId((current) =>
													current === message.id ? null : message.id,
												);
											}}
										>
											⋮
										</button>
										{openDeleteMenuId === message.id && (
											<div
												className="messenger-message-menu-options"
												role="menu"
												aria-label="Дії з повідомленням"
											>
												<button
													type="button"
													role="menuitem"
													onClick={() => {
														setOpenDeleteMenuId(null);
														onReply(message);
													}}
												>
													Відповісти
												</button>
												<button
													type="button"
													role="menuitem"
													disabled={pendingPinnedMessageIds.has(message.id)}
													onClick={() => {
														setOpenDeleteMenuId(null);
														onTogglePin(message);
													}}
												>
													{message.isPinned ? 'Відкріпити' : 'Прикріпити'}
												</button>
												<button
													type="button"
													role="menuitem"
													disabled={pendingSavedMessageIds.has(message.id)}
													onClick={() => {
														setOpenDeleteMenuId(null);
														onToggleSaved(message);
													}}
												>
													{savedMessageIds.has(message.id)
														? 'Прибрати зі збережених'
														: 'Зберегти повідомлення'}
												</button>
												{isOwnMessage && (
													<button
														type="button"
														role="menuitem"
														onClick={() => {
															setOpenDeleteMenuId(null);
															onStartEdit(message);
														}}
													>
														Змінити
													</button>
												)}
												<button
													type="button"
													role="menuitem"
													onClick={() => {
														setOpenDeleteMenuId(null);
														onDeleteForMe(message.id);
													}}
												>
													Видалити для мене
												</button>
												{isOwnMessage && (
													<button
														type="button"
														role="menuitem"
														onClick={() => {
															setOpenDeleteMenuId(null);
															onDelete(message.id);
														}}
													>
														Видалити для всіх
													</button>
												)}
											</div>
										)}
									</div>
								</div>
							)}
							{message.files.length > 0 && (
								<div className="messenger-message-attachments">
									{message.files.map((file) => (
										<ChatMessageAttachment
											key={file.name}
											file={file}
										/>
									))}
								</div>
							)}
							<div className="messenger-message-footer">
								<div className="chat-message-actions">
									{availableReactionOptions
										.filter(
											(option) =>
												getReactionSummary(message.reactions, option.value)
													.count > 0,
										)
										.map((option) => {
											const summary = getReactionSummary(
												message.reactions,
												option.value,
											);
											const { count, isReactedByMe: selected } = summary;
											return (
												<button
													type="button"
													key={option.value}
													className={`chat-reaction${selected ? ' selected' : ''}`}
													title={option.value}
													aria-label={`${option.value}: ${count}`}
													aria-pressed={selected}
													disabled={
														connection !== 'connected' ||
														pendingReactionMessageIds.has(message.id)
													}
													onClick={() =>
														onToggleReaction(message, option.value)
													}
												>
													{option.label}
													{count > 0 ? ` ${count}` : ''}
												</button>
											);
										})}
									{availableReactionOptions.length > 0 && (
										<div
											className="chat-reaction-picker"
											role="group"
											aria-label="Вибрати реакцію"
										>
											{availableReactionOptions.map((option) => {
												const summary = getReactionSummary(
													message.reactions,
													option.value,
												);
												const { count, isReactedByMe: selected } = summary;
												return (
													<button
														type="button"
														key={option.value}
														className={`chat-reaction${selected ? ' selected' : ''}`}
														title={option.value}
														aria-label={`${option.value}: ${count}`}
														aria-pressed={selected}
														disabled={
															connection !== 'connected' ||
															pendingReactionMessageIds.has(message.id)
														}
														onClick={() =>
															onToggleReaction(message, option.value)
														}
													>
														{option.label}
														{count > 0 ? ` ${count}` : ''}
													</button>
												);
											})}
										</div>
									)}
								</div>
								<time dateTime={message.createdAt}>
									{new Date(message.createdAt).toLocaleTimeString('uk-UA', {
										hour: '2-digit',
										minute: '2-digit',
									})}
								</time>
							</div>
						</div>
						</article>
					);
				})}
			</div>
		</>
	);
}
