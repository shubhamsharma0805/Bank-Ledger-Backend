const mongoose = require('mongoose');
const bcrypt = require("bcryptjs")


const userSchema = new mongoose.Schema({
    email:{
        type: String,
        required: [  true, 'Email is required for creating user'],
        trim: true,
        lowercase: true,
        match: [ /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please fill a valid email address' ],
        unique: [true, 'Email already exists']
    },
    name : {
        type: String,
        required: [ true, 'Name is required for creating an account'],
    },
    password : {
        type: String,
        required: [ true, 'Password is required for creating an account'],
        minlength: [ 6, 'Password must be at least 6 characters long'],
        select: false
    },
    systemUser: {
        type: Boolean,
        default: false,
        immutable: true,
        select: false
    },
    balancePin: {
        type: String,
        select: false,
        default: null
    },
    pinLength: {
        type: Number,
        enum: [4, 6],
        default: null,
        select: false
    },
    pinAttempts: {
        type: Number,
        default: 0,
        select: false
    },
    pinLockedUntil: {
        type: Date,
        default: null,
        select: false
    }
},{
    timestamps: true
})

userSchema.pre("save", async function() {
    if (this.isModified("password")) {
        this.password = await bcrypt.hash(this.password, 10);
    }
    if (this.isModified("balancePin") && this.balancePin) {
        this.balancePin = await bcrypt.hash(this.balancePin, 10);
    }
})

userSchema.methods.comparePassword = async function(password){
    return await bcrypt.compare(password, this.password)
}

userSchema.methods.comparePin = async function(pin){
    if (!this.balancePin) return false;
    return await bcrypt.compare(String(pin), this.balancePin);
}

const userModel = mongoose.model("user", userSchema);

module.exports = userModel;