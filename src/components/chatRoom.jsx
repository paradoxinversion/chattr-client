import React, { useEffect } from "react";
import User from "./user";
import ChatMessageList from "./chatMessageList";
import io from "socket.io-client";
import PrivateChat from "./privateChat";
import ControlPanel from "./controlPanel";
import store from "store";
const serverURL = process.env.REACT_APP_SERVER_URL;
const socketUrl = `${serverURL}`;
 /**
 * At ChatRoom represents a space where many users
 * take part in a discussion.
 */
const ChatRoom = () => {
  // const [socket, setSocket] = React.useState(null);
  const [chatMessages, setChatMessages] = React.useState([]);
  const [privateChatMessages, setPrivateChatMessages] = React.useState({});
  const [users, setUsers] = React.useState([]);
  const [chatInput, setChatInput] = React.useState("");
  const [userSelected, setUserSelected] = React.useState(null);
  const [privateChannel, setPrivateChannel] = React.useState("");
  const [scrollToNewMessages, setScrollToNewMessages] = React.useState(true);
  const [unacknowledgedPms, setUnacknowledgedPms] = React.useState([]);
  const [showUserCP, setShowUserCP] = React.useState(false);
  const [usernameChange, setUsernameChange] = React.useState("");
  const [blocklist, setBlocklist] = React.useState([]);
  const [blockedBy, setBlockedBy] = React.useState([]);
  const [me, setMe] = React.useState(null);

  useEffect(() => {
    console.log("ChatRoom mounted");
    // Initialize socket connection
    const socket = io(socketUrl, {
      transports: ["websocket"],
      query: {
        token: store.get("chattr"),
      },
    });

    socket.on("set-username", (username) => {
      const me = username;
      setMe(me);
    });

    socket.on("chat-message-broadcast", (message) => {
      const messages = chatMessages;
      if (
        !blocklist.includes(message.fromUID) &&
        !blockedBy.includes(message.fromUID)
      ) {
        messages.push(message);
        setChatMessages(messages);
        if (scrollToNewMessages) scrollToChatBottom();
      }
    });

    socket.on("user-connected", ({ user, chatHistory }) => {
      setChatMessages(chatHistory);
      setMe(user);
      setBlocklist(user.blockList || []);
      setBlockedBy(user.blockedBy || []);
    });

    socket.on("ban-user", ({ bannedUser }) => {
      const messages = chatMessages.slice();
      messages.push({
        id: "system",
        time: Date.now(),
        message: `${bannedUser} has been banned from chat.`,
      });
      setChatMessages(messages);
    });

    socket.on("block-user", ({ blocklist, blockedBy }) => {
      if (blocklist) {
        setBlocklist(blocklist);
      }
      if (blockedBy) {
        setBlockedBy(blockedBy);
      }
    });

    socket.on("unblock-user", ({ blocklist, blockedBy }) => {
      if (blocklist) {
        setBlocklist(blocklist);
      }

      if (blockedBy) {
        setBlockedBy(blockedBy);
      }
    });

    socket.on("room-user-change", (data) => {
      const blockedByIds = blockedBy.map((user) => user.userId);
      const blockedIds = blocklist.map((user) => user.userId);
      if (
        !blockedByIds.includes(data.user.userId) &&
        !blockedIds.includes(data.user.userId)
      ) {
        const messages = chatMessages.slice();
        messages.push({
          id: "system",
          time: Date.now(),
          message: data.message,
        });
        setChatMessages(messages);
        setUsers(data.users);
      }
    });

    socket.on("room-user-update", ({ users }) => {
      const me = users.find((user) => {
        return user.userId === me.userId;
      });

      setUsers(users);
      setMe(me);
    });

    socket.on("pm", (data) => {
      // get the pm history w/ that user key
      // copy it, add as with normal messages
      // the to for sender, and from for reciever
      const allPms = privateChatMessages;
      if (data.to === me.socketId) {
        // this is something we recieved.
        let userPmHistory = allPms[data.from];
        if (!userPmHistory) allPms[data.from] = [];
        allPms[data.from].push(data);
      }

      if (data.from === me.socketId) {
        // this is to someone else
        let userPmHistory = allPms[data.to];
        if (!userPmHistory) allPms[data.to] = [];
        allPms[data.to].push(data);
      }

      if (data.from !== me.socketId) {
        if (
          !userSelected ||
          (userSelected &&
            userSelected.socketId !== data.from)
        ) {
          const unacknowledgedPms = unacknowledgedPms;
          unacknowledgedPms.push(data.from);
          setUnacknowledgedPms(unacknowledgedPms);
        }
      }
      setPrivateChatMessages(allPms);
      if (scrollToNewMessages) this.scrollToPMBottom();
    });
    // setSocket(socket);
    return () => {
      if (socket) {
        socket.disconnect();
      }
    };
  }, []);


  const handleInput = (e) => {
    setChatInput(e.target.value);
  };

  /**
   * Opens a new PM channel with the specified user.
   * @param {*} user
   */
  const initiatePrivateChat = (user) => {
    if (user.socketId !== me.socketId) {
      openPrivateChat(user);
      const unacknowledgedPms = unacknowledgedPms.filter(
        (unacknowledgedUser) => user.socketId !== unacknowledgedUser
      );
      setUnacknowledgedPms(unacknowledgedPms);
    } else {
      if (privateChannel) {
        closePrivateChat();
      }
      setSShowUserCP(true);
    }
  }

  /**
   * Show the user's control panel, closing private chat if necessary.
   * @param {*} show
   */
  const toggleUserControlPanel = (show) => {
    if (privateChannel) {
      closePrivateChat();
    }
    setSShowUserCP(show);
  };
  /**
   * Open a new chat with the selected user.
   * @param {*} user
   */
  const openPrivateChat = (user) => {
    setUserSelected(user);
    setPrivateChannel(user.socketId);
    socket.emit("private-chat-initiated", user.socketId);
  };

  /**
   * Close private chat and unset the selected user/channel.
   */
  const closePrivateChat = () => {
    setUserSelected(null);
    setPrivateChannel("");
  };

  /**
   * Scroll public chat to the end of chat history
   */
  const scrollToChatBottom = () => {
    const chatBottom = document.getElementById("chat-bottom");
    chatBottom && chatBottom.scrollIntoView();
  }

  /***
   * Scroll a Private chat to the end of chat history
   */
  const scrollToPMBottom = () => {
    const pmBottom = document.getElementById("pm-bottom");
    pmBottom && pmBottom.scrollIntoView();
  }

  /***
   * Determines whether the chat is scroll all the way to the bottom
   * according to its current clientHeight/scrolltop. If scrolled
   * to the end, will set state to scroll to new messages.
   */
  const setChatScrollState = (e) => {
    const chatScrolledToEnd =
      e.target.scrollTop + e.target.clientHeight === e.target.scrollHeight;
    if (chatScrolledToEnd) {
      setSScrollToNewMessages(true);
    } else {
      this.setState({ scrollToNewMessages: false });
    }
  }

  /***
   * Send a message (to chat or another specific user).
   * Messages to specific users have the `toUID` & `to`
   * properties. General chat messages do not.
   */
   const sendMessage = (e, socket, chatInput, user, isServerMessage) => {
    if (chatInput.trim().length > 0) {
      if (!user) {
        socket.emit("chat-message-sent", {
          message: chatInput,
          from: me.socketId,
          fromUID: me.userId,
          isServerMessage,
        });
      } else {
        // evt, msg, user
        socket.emit("chat-message-sent", {
          message: chatInput,
          to: user.socketId,
          toUID: user.userId,
          from: me.socketId,
          fromUID: me.userId,
        });
      }
      setChatInput("");
      e.target.value = "";
    }
  }

  /***
   * Add a specified user to the client's blocklist.
   */
  const blockUser = (userToBlock) => {
    socket.emit("block-user", {
      userId: userToBlock.userId,
    });
    // const blocklist = this.state.blocklist.slice();
    // blocklist.push(userToBlock.socketId);
    // this.setState({ blocklist });
  }

  const banUser = (userId) => {
    if (me.role === process.env.REACT_APP_ADMIN_USER_ROLE) {
      const userClientToBan = users.find(
        (user) => user.userId === userId
      );
      this.state.socket.emit("ban-user", userClientToBan.socketId);
    }
  }
  // render() {
    // const { socket, chatMessages, users, chatInput, userSelected } = this.state;
    return (
      <React.Fragment>
        <div
          id="chat-room"
          className="border flex flex-col flex-grow overflow-y-hidden sm:flex-row"
        >
          <div
            onScroll={this.setChatScrollState}
            id="chat-area"
            className="flex-grow sm:w-3/4 p-4 overflow-y-scroll"
          >
            {this.state.showUserCP ? (
              <ControlPanel
                blocklist={this.state.blocklist}
                users={this.state.users}
                socket={this.state.socket}
                showUserCP={this.showUserCP}
                banUserFn={this.banUser}
                isAdmin={
                  this.state.me.role === process.env.REACT_APP_ADMIN_USER_ROLE
                }
                clientUser={this.state.me}
              />
            ) : (
              <React.Fragment>
                {userSelected ? (
                  <PrivateChat
                    onPrivateChatExit={this.closePrivateChat}
                    user={userSelected}
                    blockUser={this.blockUser}
                    userChatMessages={
                      this.state.privateChatMessages[userSelected.id]
                    }
                    scrollCallback={this.setChatScrollState}
                    socket={socket}
                  />
                ) : (
                  <React.Fragment>
                    <ChatMessageList
                      blocklist={this.state.blocklist}
                      blockedBy={this.state.blockedBy}
                      messages={chatMessages}
                    />
                    <div id="chat-bottom" />
                  </React.Fragment>
                )}
              </React.Fragment>
            )}
          </div>
          <div
            id="user-area"
            className="whitespace-no-wrap h-20 sm:border-l sm:h-auto sm:w-1/4 "
          >
            <div className="overflow-x-scroll sm:overflow-x-visible sm:h-full sm:flex sm:flex-col sm:overflow-y-scroll">
              {users
                .filter(
                  (user) =>
                    !this.state.blockedBy.includes(user.userId) &&
                    !this.state.blocklist.includes(user.userId)
                )
                .map((user) => {
                  return (
                    <User
                      key={user.id}
                      onUserClick={this.initiatePrivateChat}
                      initiatePrivateChatFn={this.initiatePrivateChat}
                      blockUserFn={this.blockUser}
                      showUserCP={this.showUserCP}
                      user={user}
                      isClient={user.id === this.state.me.id}
                      isAdmin={
                        user.role === process.env.REACT_APP_ADMIN_USER_ROLE
                      }
                      pmNotice={this.state.unacknowledgedPms.includes(user.id)}
                    />
                  );
                })}
            </div>
          </div>
        </div>
        <div id="user-input">
          <div id="input-area" className="flex">
            <form
              ref={this.chatInputForm}
              className="flex flex-grow border m-2"
            >
              <textarea
                id="chatInput"
                name="chatInput"
                className="flex-grow resize-none border m-2 rounded"
                value={chatInput}
                onChange={this.handleInput}
                onKeyDown={(e) => {
                  if (e.keyCode === 13 && !e.shiftKey) {
                    this.sendMessage(e, socket, chatInput, userSelected);
                  }
                }}
                onKeyUp={(e) => {
                  if (e.keyCode === 13 && !e.shiftKey) {
                    e.target.value = "";
                  }
                }}
              />
              <button
                className="rounded border p-2 m-2"
                onClick={(e) => {
                  e.preventDefault();
                  this.sendMessage(e, socket, chatInput, userSelected, false);
                }}
              >
                Send
              </button>
              {this.state.me &&
                this.state.me.role ===
                  process.env.REACT_APP_ADMIN_USER_ROLE && (
                  <button
                    className="rounded border p-2 m-2"
                    onClick={(e) => {
                      e.preventDefault();
                      this.sendMessage(
                        e,
                        socket,
                        chatInput,
                        userSelected,
                        true
                      );
                    }}
                  >
                    SERVER MESSAGE
                  </button>
                )}
            </form>
          </div>
        </div>
      </React.Fragment>
    );
  }
// }

export default ChatRoom;
